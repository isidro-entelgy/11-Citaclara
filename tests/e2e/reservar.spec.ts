import AxeBuilder from "@axe-core/playwright";
import { type BrowserContext, expect, type Page, test } from "@playwright/test";
import { formatearFecha } from "../../src/dominio/formato.ts";
import { enMadrid, instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import { crearAcceso } from "../../src/servidor/acceso.ts";
import { bd } from "../../src/servidor/bd.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const DIA_MS = 24 * 60 * 60 * 1000;

/** Un martes futuro, para que las pruebas no dependan del día en que se ejecutan. */
const FECHA = (() => {
  let dia = Date.now() + 7 * DIA_MS;
  while (new Date(dia).getUTCDay() !== 2) dia += DIA_MS;
  return enMadrid(new Date(dia)).fecha;
})();

let clinica: ClinicaDePrueba;

const entrar = (context: BrowserContext, idAcceso: string, url = "http://localhost:3100") =>
  context.addCookies([{ name: "acceso", value: idAcceso, url }]);

test.beforeEach(async ({ context, baseURL }) => {
  clinica = await crearClinica();
  await entrar(context, clinica.contexto.idAcceso, baseURL);
});

async function elegir(page: Page, campo: string, opcion: string) {
  await page.getByRole("combobox", { name: campo }).click();
  await page.getByRole("option", { name: opcion, exact: true }).click();
}

async function elegirPaciente(page: Page, busqueda = "alvaro", nombre = "Álvaro Núñez") {
  await page.getByLabel("Buscar por nombre o teléfono").fill(busqueda);
  await page.getByRole("button", { name: nombre }).click();
}

const registrar = (page: Page) => page.getByRole("button", { name: "Registrar cita" });
const aviso = (page: Page) => page.getByRole("main").getByRole("alert");

async function citas() {
  const filas = await bd()<{ profesional: string; paciente: string; inicio: Date; fin: Date }[]>`
    SELECT p.nombre AS profesional, f.nombre AS paciente, c.inicio, c.fin
    FROM cita c
      JOIN profesional p ON p.id = c.profesional_id
      JOIN paciente f ON f.id = c.paciente_id
    WHERE c.clinica_id = ${clinica.id} ORDER BY c.inicio`;
  return [...filas];
}

async function sinDesplazamientoHorizontal(page: Page) {
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBe(0);
}

test("[H1-E1] [FR-002] registra una cita y vuelve a la agenda del profesional y el día", async ({
  page,
}) => {
  await page.goto("/citas/nueva");
  await elegir(page, "Profesional", "María");
  await elegir(page, "Servicio", "Sesión de fisioterapia");
  await elegirPaciente(page);
  await page.getByLabel("Día").fill(FECHA);
  // [FR-020] El campo nativo cambia de formato según el navegador; la fecha completa, no.
  await expect(page.getByLabel("Día")).toHaveAccessibleDescription(formatearFecha(FECHA));
  await elegir(page, "Hora", "10:00");

  const resumen = page.getByRole("region", { name: "Resumen" });
  await expect(resumen).toContainText(formatearFecha(FECHA));
  await expect(resumen).toContainText("10:00");
  await expect(resumen).toContainText("10:45");
  await expect(resumen).toContainText("45 min");
  await expect(resumen).toContainText("40,00 €");
  await sinDesplazamientoHorizontal(page);

  await registrar(page).click();
  await expect(page).toHaveURL(`/agenda?profesional=${clinica.maria.id}&fecha=${FECHA}`);
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toContainText("María");
  await expect(titulo).toContainText(formatearFecha(FECHA));

  expect(await citas()).toEqual([
    {
      profesional: "María",
      paciente: "Álvaro Núñez",
      inicio: instanteEnMadrid(FECHA, "10:00"),
      fin: instanteEnMadrid(FECHA, "10:45"),
    },
  ]);
});

test("[H1-E2] [FR-004] un rechazo explica el motivo y conserva los datos", async ({ page }) => {
  await insertarCita(clinica, instanteEnMadrid(FECHA, "10:00"), instanteEnMadrid(FECHA, "10:45"));
  await page.goto(`/citas/nueva?profesional=${clinica.maria.id}&fecha=${FECHA}&hora=10:30`);
  await elegir(page, "Servicio", "Sesión de fisioterapia");
  await elegirPaciente(page);
  await registrar(page).click();

  await expect(aviso(page)).toContainText("María ya tiene una cita a esa hora. Elige otra hora.");
  await expect(page.getByRole("combobox", { name: "Profesional" })).toContainText("María");
  await expect(page.getByRole("combobox", { name: "Servicio" })).toContainText(
    "Sesión de fisioterapia",
  );
  await expect(page.getByText("Álvaro Núñez")).toBeVisible();
  await expect(page.getByLabel("Día")).toHaveValue(FECHA);
  await expect(page.getByRole("combobox", { name: "Hora" })).toContainText("10:30");
  expect(await citas()).toHaveLength(1);

  await elegir(page, "Hora", "10:45");
  await registrar(page).click();
  await expect(page).toHaveURL(/\/agenda/);
  expect(await citas()).toHaveLength(2);
});

test("[H1-E8] [FR-006] crea una ficha durante el alta sin perder lo elegido", async ({ page }) => {
  await insertarCita(clinica, instanteEnMadrid(FECHA, "10:00"), instanteEnMadrid(FECHA, "10:45"));
  await page.goto(`/citas/nueva?profesional=${clinica.maria.id}&fecha=${FECHA}&hora=10:00`);
  await elegir(page, "Servicio", "Sesión de fisioterapia");

  await page.getByRole("button", { name: "Nuevo paciente" }).click();
  const ficha = page.getByRole("dialog", { name: "Nuevo paciente" });
  await ficha.getByLabel("Nombre").fill("Carmen Díaz");
  await ficha.getByRole("button", { name: "Guardar ficha" }).click();
  await expect(ficha.getByRole("alert")).toContainText("Escribe el teléfono del paciente.");
  await ficha.getByLabel("Teléfono").fill("633 444 555");
  await ficha.getByRole("button", { name: "Guardar ficha" }).click();

  await expect(ficha).toBeHidden();
  await expect(page.getByText("Carmen Díaz")).toBeVisible();
  await expect(page.getByText("633 444 555")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Profesional" })).toContainText("María");
  await expect(page.getByRole("combobox", { name: "Servicio" })).toContainText(
    "Sesión de fisioterapia",
  );
  await expect(page.getByLabel("Día")).toHaveValue(FECHA);
  await expect(page.getByRole("combobox", { name: "Hora" })).toContainText("10:00");

  // La ficha se conserva y sigue elegida aunque la cita se rechace.
  await registrar(page).click();
  await expect(aviso(page)).toContainText("María ya tiene una cita a esa hora.");
  await expect(page.getByText("Carmen Díaz")).toBeVisible();
  await elegir(page, "Hora", "12:00");
  await registrar(page).click();
  await expect(page).toHaveURL(/\/agenda/);
  expect((await citas()).map((c) => c.paciente)).toEqual(["Álvaro Núñez", "Carmen Díaz"]);
});

test("[H1-E9] [FR-007] solo ofrece los servicios del profesional y los vacía al cambiarlo", async ({
  page,
}) => {
  await page.goto("/citas/nueva");
  await elegir(page, "Profesional", "María");
  const servicio = page.getByRole("combobox", { name: "Servicio" });
  await servicio.click();
  await expect(page.getByRole("option")).toHaveText(["Sesión de fisioterapia"]);
  await page.getByRole("option", { name: "Sesión de fisioterapia" }).click();

  await elegir(page, "Profesional", "Jorge");
  await expect(servicio).toContainText("Sesión de fisioterapia");

  await elegir(page, "Profesional", "Lucía");
  await expect(servicio).not.toContainText("Sesión de fisioterapia");
  await servicio.click();
  await expect(page.getByRole("option")).toHaveText(["Consulta de nutrición"]);
});

test("[RN1] una doble pulsación no crea dos citas", async ({ page }) => {
  await page.goto(`/citas/nueva?profesional=${clinica.maria.id}&fecha=${FECHA}&hora=10:00`);
  await elegir(page, "Servicio", "Sesión de fisioterapia");
  await elegirPaciente(page);

  let envios = 0;
  await page.route("**/citas/nueva**", async (ruta) => {
    if (ruta.request().method() === "POST") {
      envios++;
      await new Promise((seguir) => setTimeout(seguir, 300));
    }
    await ruta.continue();
  });
  await registrar(page).evaluate((boton: HTMLButtonElement) => {
    boton.click();
    boton.click();
  });
  await expect(page.getByRole("button", { name: "Registrando…" })).toBeDisabled();
  await expect(page).toHaveURL(/\/agenda/);
  expect(envios).toBe(1);
  expect(await citas()).toHaveLength(1);
});

test("[FR-018] si el acceso caduca, no registra la cita y al volver el alta aparece vacía", async ({
  page,
  context,
  baseURL,
}) => {
  await page.goto("/citas/nueva");
  await elegir(page, "Profesional", "María");
  await elegir(page, "Servicio", "Sesión de fisioterapia");
  await elegirPaciente(page);
  await page.getByLabel("Día").fill(FECHA);
  await elegir(page, "Hora", "10:00");

  await bd()`UPDATE acceso SET caduca_en = now() WHERE clinica_id = ${clinica.id}`;
  await registrar(page).click();
  await expect(page).toHaveURL("/entrar");
  await expect(page.getByText("Álvaro Núñez")).toHaveCount(0);
  expect(await citas()).toEqual([]);

  const { idAcceso } = await crearAcceso(clinica.id, () => new Date());
  await entrar(context, idAcceso, baseURL);
  await page.goto("/citas/nueva");
  await expect(page.getByRole("combobox", { name: "Profesional" })).toContainText("Elige");
  await expect(page.getByText("Álvaro Núñez")).toHaveCount(0);
  await expect(page.getByLabel("Día")).toHaveValue("");
  await expect(page.getByRole("combobox", { name: "Hora" })).toContainText("Elige");
});

test("[FR-018] [FR-019] el alta exige acceso e ignora valores que no son válidos", async ({
  page,
  context,
}) => {
  const otra = await crearClinica();
  await page.goto(`/citas/nueva?profesional=${otra.maria.id}&fecha=2027-02-30&hora=10:07`);
  await expect(page.getByRole("combobox", { name: "Profesional" })).toContainText("Elige");
  await expect(page.getByLabel("Día")).toHaveValue("");
  await expect(page.getByRole("combobox", { name: "Hora" })).toContainText("Elige");

  await context.clearCookies();
  await page.goto("/citas/nueva");
  await expect(page).toHaveURL("/entrar");
});

test("[FR-021] el alta y la ficha nueva son accesibles y caben en la pantalla", async ({
  page,
}) => {
  const analizar = async () => (await new AxeBuilder({ page }).analyze()).violations;

  await page.goto("/citas/nueva");
  await registrar(page).click();
  await expect(aviso(page)).toContainText("Elige un profesional.");
  await page.getByLabel("Buscar por nombre o teléfono").fill("alvaro");
  await expect(page.getByRole("button", { name: "Álvaro Núñez" })).toBeVisible();
  expect(await analizar()).toEqual([]);
  await sinDesplazamientoHorizontal(page);

  await page.getByRole("button", { name: "Nuevo paciente" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page
    .getByRole("dialog")
    .evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished)));
  expect(await analizar()).toEqual([]);
  await sinDesplazamientoHorizontal(page);
});
