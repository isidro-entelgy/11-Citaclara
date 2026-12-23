import { readdirSync, readFileSync } from "node:fs";
import { expect, type Page, request, test } from "@playwright/test";
import { enMadrid, instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import { crearAcceso } from "../../src/servidor/acceso.ts";
import { bd } from "../../src/servidor/bd.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const DIA_MS = 24 * 60 * 60 * 1000;
const PACIENTE = "Zoraida Peláez";
const TELEFONO = "655 123 987";
const DATOS = [PACIENTE, TELEFONO, "María", "Jorge", "Lucía", "Clínica de prueba"];

/** Un martes futuro, para que las pruebas no dependan del día en que se ejecutan. */
const FECHA = (() => {
  let dia = Date.now() + 7 * DIA_MS;
  while (new Date(dia).getUTCDay() !== 2) dia += DIA_MS;
  return enMadrid(new Date(dia)).fecha;
})();

let clinica: ClinicaDePrueba;

test.beforeEach(async () => {
  clinica = await crearClinica();
  await bd()`
    UPDATE paciente SET nombre = ${PACIENTE}, telefono = ${TELEFONO}
    WHERE id = ${clinica.paciente.id}`;
  await insertarCita(clinica, instanteEnMadrid(FECHA, "10:00"), instanteEnMadrid(FECHA, "10:45"));
});

async function foto() {
  const { id } = clinica;
  return [
    ...(await bd()`SELECT * FROM paciente WHERE clinica_id = ${id} ORDER BY id`),
    ...(await bd()`SELECT * FROM cita WHERE clinica_id = ${id} ORDER BY id`),
  ];
}

async function accesoCaducado() {
  const { idAcceso } = await crearAcceso(clinica.id, () => new Date(Date.now() - DIA_MS / 2));
  return idAcceso;
}

/** Peticiones hechas a mano, fuera del navegador, con esa cookie o sin ninguna. */
function conAcceso(idAcceso: string | undefined, baseURL: string | undefined) {
  return request.newContext({
    baseURL,
    extraHTTPHeaders: idAcceso ? { cookie: `acceso=${idAcceso}` } : {},
  });
}

type Peticion = { url: string; headers: Record<string, string>; data: Buffer };

/** Guarda la petición de la acción que provoca `provocar`. Solo llega al servidor si `enviar`. */
async function capturar(
  page: Page,
  provocar: () => Promise<unknown>,
  enviar = false,
): Promise<Peticion> {
  const { promise, resolve } = Promise.withResolvers<Peticion>();
  await page.route("**/*", async (ruta) => {
    const peticion = ruta.request();
    if (peticion.method() !== "POST") return ruta.continue();
    const { cookie: _, "content-length": __, ...headers } = await peticion.allHeaders();
    resolve({
      url: peticion.url(),
      headers: Object.fromEntries(Object.entries(headers).filter(([k]) => !k.startsWith(":"))),
      data: peticion.postDataBuffer() ?? Buffer.alloc(0),
    });
    await (enviar ? ruta.continue() : ruta.abort());
  });
  await provocar();
  const peticion = await promise;
  if (enviar) await page.waitForLoadState("networkidle");
  await page.unroute("**/*");
  return peticion;
}

/** Recorre las pantallas con un acceso válido y devuelve la petición de cada acción. */
async function capturarAcciones(page: Page): Promise<Record<string, Peticion>> {
  const boton = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto(`/agenda?profesional=${clinica.maria.id}&fecha=${FECHA}`);
  await expect(page.getByText(PACIENTE)).toBeVisible();
  const tieneAcceso = await capturar(page, () =>
    page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))),
  );
  await boton("Cancelar cita").click();
  const cambiarEstadoCita = await capturar(page, () => boton("Sí, cancelar la cita").click());

  await page.goto(`/citas/nueva?profesional=${clinica.maria.id}&fecha=${FECHA}&hora=12:00`);
  await page.getByRole("combobox", { name: "Servicio" }).click();
  await page.getByRole("option", { name: "Sesión de fisioterapia" }).click();
  await boton("Nuevo paciente").click();
  await page.getByLabel("Nombre", { exact: true }).fill("Eva");
  await page.getByLabel("Teléfono", { exact: true }).fill("600 000 002");
  const crearPaciente = await capturar(page, () => boton("Guardar ficha").click());
  await page.keyboard.press("Escape");
  const buscarPacientes = await capturar(
    page,
    () => page.getByLabel("Buscar por nombre o teléfono").fill("zoraida"),
    true,
  );
  await page.getByRole("button", { name: PACIENTE }).click();
  const crearCita = await capturar(page, () => boton("Registrar cita").click());
  const salir = await capturar(page, () => boton("Salir").click());
  return {
    tieneAcceso,
    cambiarEstadoCita,
    crearPaciente,
    buscarPacientes,
    crearCita,
    salir,
  };
}

async function repetir(peticion: Peticion | undefined, idAcceso: string | undefined) {
  if (!peticion) throw new Error("Falta la petición.");
  const { url, headers, data } = peticion;
  const cliente = await request.newContext();
  const respuesta = await cliente.post(url, {
    data,
    headers: { ...headers, ...(idAcceso && { cookie: `acceso=${idAcceso}` }) },
    maxRedirects: 0,
  });
  const texto = await respuesta.text();
  await cliente.dispose();
  return texto;
}

function sinDatos(texto: string, donde: string) {
  for (const dato of DATOS) expect(texto, donde).not.toContain(dato);
}

const rutas = () => [
  "/",
  `/agenda?profesional=${clinica.maria.id}&fecha=${FECHA}`,
  `/citas/nueva?profesional=${clinica.maria.id}&fecha=${FECHA}&hora=12:00`,
];

test("[SC-008] estas pruebas abarcan todas las rutas", () => {
  const archivos = readdirSync("src/app", { recursive: true, encoding: "utf8" });
  const existentes = archivos
    .map((archivo) => archivo.replaceAll("\\", "/"))
    .filter((archivo) => /(^|\/)(page|route)\.tsx?$/.test(archivo))
    .map((archivo) => `/${archivo.replace(/\/?(page|route)\.tsx?$/, "")}`);
  const probadas = rutas().map((ruta) => ruta.replace(/\?.*/, ""));
  expect(existentes.sort()).toEqual([...probadas, "/entrar"].sort());
});

test("[SC-008] [FR-018] ninguna ruta responde con datos sin un acceso vigente", async ({
  baseURL,
}) => {
  const casos = {
    "sin acceso": undefined,
    "acceso inventado": "inventado",
    "acceso caducado": await accesoCaducado(),
  };
  for (const [caso, idAcceso] of Object.entries(casos)) {
    const cliente = await conAcceso(idAcceso, baseURL);
    for (const ruta of rutas()) {
      const pagina = await cliente.get(ruta);
      expect(new URL(pagina.url()).pathname, `${caso}: ${ruta}`).toBe("/entrar");
      sinDatos(await pagina.text(), `${caso}: ${ruta}`);
      // Así pide Next.js los datos al cambiar de página, sin cargarla entera.
      const datos = await cliente.get(ruta, { headers: { RSC: "1" }, maxRedirects: 0 });
      sinDatos(await datos.text(), `${caso}: ${ruta} (RSC)`);
    }
    await cliente.dispose();
  }

  // Con acceso sí hay datos: lo anterior no se cumple por pedir algo equivocado.
  const cliente = await conAcceso(clinica.contexto.idAcceso, baseURL);
  expect(await (await cliente.get(rutas()[1] ?? "")).text()).toContain(PACIENTE);
  await cliente.dispose();
});

test("[SC-008] [FR-019] ninguna acción sirve sin acceso, caducada, tras salir o desde otra clínica", async ({
  page,
  context,
  baseURL,
}) => {
  await context.addCookies([
    { name: "acceso", value: clinica.contexto.idAcceso, url: baseURL ?? "" },
  ]);
  const acciones = await capturarAcciones(page);
  const existentes = readdirSync("src/acciones")
    .map((archivo) => readFileSync(`src/acciones/${archivo}`, "utf8"))
    .filter((codigo) => codigo.startsWith('"use server"'))
    .flatMap((codigo) => [...codigo.matchAll(/^export async function (\w+)/gm)].map((m) => m[1]));
  // `entrar` es la única que no exige acceso.
  expect([...Object.keys(acciones), "entrar"].sort()).toEqual(existentes.sort());

  const { idAcceso: cerrado } = await crearAcceso(clinica.id, () => new Date());
  expect(await repetir(acciones.tieneAcceso, cerrado)).toMatch(/^1:true$/m);
  await repetir(acciones.salir, cerrado);

  const antes = await foto();
  const conDatos = ["cambiarEstadoCita", "crearPaciente", "buscarPacientes", "crearCita"];
  const casos = {
    "sin acceso": undefined,
    "acceso inventado": "inventado",
    "acceso caducado": await accesoCaducado(),
    "tras salir": cerrado,
  };
  for (const [caso, idAcceso] of Object.entries(casos)) {
    for (const nombre of conDatos) {
      const respuesta = await repetir(acciones[nombre], idAcceso);
      expect(respuesta, `${caso}: ${nombre}`).toContain('"motivo":"acceso_caducado"');
      sinDatos(respuesta, `${caso}: ${nombre}`);
    }
    expect(await repetir(acciones.tieneAcceso, idAcceso), caso).toMatch(/^1:false$/m);
  }

  const otra = await crearClinica();
  for (const nombre of ["cambiarEstadoCita", "crearCita"]) {
    const respuesta = await repetir(acciones[nombre], otra.contexto.idAcceso);
    expect(respuesta, nombre).toContain('"motivo":"no_encontrado"');
  }
  const busqueda = await repetir(acciones.buscarPacientes, otra.contexto.idAcceso);
  expect(busqueda).toContain('"pacientes":[]');
  expect(await foto()).toEqual(antes);

  // Con un acceso vigente, las mismas peticiones sí se cumplen.
  for (const nombre of conDatos) {
    expect(await repetir(acciones[nombre], clinica.contexto.idAcceso), nombre).toContain(
      '"ok":true',
    );
  }
  expect(await foto()).not.toEqual(antes);
});
