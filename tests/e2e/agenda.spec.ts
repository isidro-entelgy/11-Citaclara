import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { formatearFecha } from "../../src/dominio/formato.ts";
import { enMadrid, instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const DIA_MS = 24 * 60 * 60 * 1000;

/** Días futuros, contados desde un martes, para no depender de cuándo se ejecutan las pruebas. */
const MARTES_MS = (() => {
  let dia = Date.now() + 7 * DIA_MS;
  while (new Date(dia).getUTCDay() !== 2) dia += DIA_MS;
  return dia;
})();
const dia = (n: number) => enMadrid(new Date(MARTES_MS + n * DIA_MS)).fecha;
const [LUNES, MARTES, MIERCOLES, SABADO] = [dia(-1), dia(0), dia(1), dia(4)];
const a = (hora: string) => instanteEnMadrid(MARTES, hora);

let clinica: ClinicaDePrueba;

test.beforeEach(async ({ context, baseURL }) => {
  clinica = await crearClinica();
  const { idAcceso } = clinica.contexto;
  await context.addCookies([{ name: "acceso", value: idAcceso, url: baseURL }]);
});

const abrir = (page: Page, fecha = MARTES, profesional = clinica.maria.id) =>
  page.goto(`/agenda?profesional=${profesional}&fecha=${fecha}`);
const titulo = (page: Page) => page.getByRole("heading", { level: 1 });
const columna = (page: Page) => page.getByRole("list", { name: "Horas del día" });
const tramos = (page: Page) => columna(page).getByRole("listitem");

async function comprobarPantalla(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((x) => x.finished)));
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra).toBe(0);
}

test("[H2-E1] [H2-E5] [FR-010] muestra citas, huecos y lo que no ocupa tiempo", async ({
  page,
}) => {
  await insertarCita(clinica, a("10:00"), a("10:30"));
  await insertarCita(clinica, a("11:00"), a("11:45"), { estado: "completada" });
  await insertarCita(clinica, a("10:00"), a("10:45"), { estado: "cancelada" });
  await insertarCita(clinica, a("12:00"), a("12:45"), { estado: "no_asistida" });
  await abrir(page);

  await expect(tramos(page)).toHaveCount(5);
  for (const [i, textos] of [
    ["9:00", "10:00", "Libre"],
    ["10:00", "10:30", "Álvaro Núñez", "Sesión de fisioterapia", "Reservada"],
    ["10:30", "11:00", "Libre"],
    ["11:00", "11:45", "Álvaro Núñez", "Sesión de fisioterapia", "Completada"],
    ["11:45", "20:00", "Libre"],
  ].entries()) {
    for (const texto of textos) await expect(tramos(page).nth(i)).toContainText(texto);
  }
  // SC-004: solo se destaca el primero que se puede reservar.
  await expect(page.getByText("Siguiente hueco")).toHaveCount(1);
  await expect(tramos(page).first()).toContainText("Siguiente hueco");

  const aparte = page.getByRole("region", { name: "No ocupan tiempo" }).getByRole("listitem");
  await expect(aparte).toHaveCount(2);
  await expect(aparte.first()).toContainText("Cancelada");
  await expect(aparte.last()).toContainText("No asistida");
  // Los controles se distinguen del fondo por su borde.
  for (const nombre of ["Hoy", "Día anterior", "Día siguiente"]) {
    const control = page.getByRole("link", { name: nombre });
    await expect(control).not.toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  }
  await comprobarPantalla(page);
});

test("[H2-E7] [RN9] [FR-012] distingue con texto las canceladas por el paciente", async ({
  page,
}) => {
  for (const [i, canceladaDesde] of (["recepcion", "portal", "email"] as const).entries()) {
    await insertarCita(clinica, a(`1${i}:00`), a(`1${i}:45`), {
      estado: "cancelada",
      canceladaDesde,
    });
  }
  await abrir(page);

  await expect(tramos(page)).toHaveCount(1);
  const aparte = page.getByRole("region", { name: "No ocupan tiempo" }).getByRole("listitem");
  await expect(aparte).toHaveCount(3);
  for (const [i, etiqueta] of [
    "Cancelada",
    "Cancelada por el paciente",
    "Cancelada por el paciente",
  ].entries()) {
    await expect(aparte.nth(i).getByText(etiqueta, { exact: true })).toBeVisible();
  }
  await comprobarPantalla(page);
});

test("[H2-E2] [H2-E3] [FR-008] recorre profesionales y días", async ({ page }) => {
  await insertarCita(clinica, a("10:00"), a("10:45"));
  await abrir(page);
  await expect(tramos(page)).toHaveCount(3);

  await page.getByRole("link", { name: "Jorge" }).click();
  await expect(titulo(page)).toContainText("Jorge");
  await expect(titulo(page)).toContainText(formatearFecha(MARTES));
  await expect(tramos(page)).toHaveCount(1);
  await expect(tramos(page)).toContainText("9:00");
  await expect(tramos(page)).toContainText("20:00");
  await expect(page.getByRole("link", { name: "Jorge" })).toHaveAttribute("aria-current", "true");

  await page.getByRole("link", { name: "Día siguiente" }).click();
  await expect(titulo(page)).toContainText(formatearFecha(MIERCOLES));
  await page.getByRole("link", { name: "Día anterior" }).click();
  await expect(titulo(page)).toContainText(formatearFecha(MARTES));
  await page.getByRole("link", { name: "Día anterior" }).click();
  await expect(titulo(page)).toContainText(formatearFecha(LUNES));
  await expect(titulo(page)).toContainText("Jorge");

  await page.getByLabel("Ir a otro día").fill(MIERCOLES);
  await expect(titulo(page)).toContainText(formatearFecha(MIERCOLES));
  await expect(page).toHaveURL(new RegExp(`fecha=${MIERCOLES}`));

  await page.getByRole("link", { name: "Hoy" }).click();
  await expect(titulo(page)).toContainText(formatearFecha(enMadrid(new Date()).fecha));
  await expect(titulo(page)).toContainText("Jorge");
  await expect(page.getByLabel("Ir a otro día")).toHaveValue(enMadrid(new Date()).fecha);
});

test("[H2-E3] [FR-021] la fecha se puede escribir con el teclado sin saltar a otro año", async ({
  page,
}) => {
  await abrir(page);
  const campo = page.getByLabel("Ir a otro día");
  const visitas: string[] = [];
  page.on("framenavigated", (marco) => visitas.push(marco.url()));

  // Al escribir el año, el campo pasa por 0002, 0020 y 0202 antes de llegar a 2028.
  await campo.focus();
  for (const valor of ["0002-02-29", "0020-02-29", "0202-02-28", "2028-02-29"]) {
    await campo.fill(valor);
    await page.waitForTimeout(600);
  }
  await expect(titulo(page)).toContainText("martes, 29 de febrero de 2028");
  await expect(campo).toBeFocused();
  const fechas = visitas.map((url) => new URL(url).searchParams.get("fecha"));
  expect(fechas.filter((fecha) => fecha !== MARTES)).toEqual(["2028-02-29"]);
});

test("[H2-E4] [FR-013] [FR-014] reserva desde un hueco y la agenda lo refleja", async ({
  page,
}) => {
  await insertarCita(clinica, a("09:00"), a("11:00"));
  await page.clock.install({ time: a("12:07") });
  await abrir(page);
  await tramos(page).nth(1).getByRole("link", { name: "Reservar" }).click();

  await expect(page.getByRole("combobox", { name: "Profesional" })).toContainText("María");
  await expect(page.getByLabel("Día")).toHaveValue(MARTES);
  await expect(page.getByRole("combobox", { name: "Hora" })).toContainText("12:15");

  await page.getByRole("combobox", { name: "Servicio" }).click();
  await page.getByRole("option", { name: "Sesión de fisioterapia" }).click();
  await page.getByLabel("Buscar por nombre o teléfono").fill("alvaro");
  await page.getByRole("button", { name: "Álvaro Núñez" }).click();
  await page.getByRole("button", { name: "Registrar cita" }).click();

  await expect(page).toHaveURL(`/agenda?profesional=${clinica.maria.id}&fecha=${MARTES}`);
  await expect(tramos(page)).toHaveCount(4);
  await expect(tramos(page).nth(2)).toContainText("12:15");
  await expect(tramos(page).nth(2)).toContainText("13:00");
  await expect(tramos(page).nth(2)).toContainText("Reservada");

  // Al volver atrás hasta la agenda anterior tampoco se ve la de antes.
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Nueva cita" })).toBeVisible();
  await page.goBack();
  await expect(tramos(page)).toHaveCount(4);
});

test("[H2-E6] [FR-011] en fin de semana indica que está cerrada y no ofrece huecos", async ({
  page,
}) => {
  await abrir(page, SABADO);
  await expect(page.getByText("La clínica está cerrada")).toBeVisible();
  await expect(page.getByText("Libre")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Reservar" })).toHaveCount(0);
  await comprobarPantalla(page);
});

test("[FR-013] un día pasado muestra los huecos, pero no se pueden reservar", async ({ page }) => {
  await abrir(page, "2026-01-13");
  await expect(tramos(page)).toHaveCount(1);
  await expect(tramos(page)).toContainText("Libre");
  await expect(page.getByRole("link", { name: "Reservar" })).toHaveCount(0);
  await expect(page.getByText("Siguiente hueco")).toHaveCount(0);
});

test("[FR-027] un hueco deja de ser reservable al pasar su hora, sin recargar", async ({
  page,
}) => {
  await insertarCita(clinica, a("09:00"), a("11:00"));
  await insertarCita(clinica, a("12:15"), a("13:00"));
  await page.clock.install({ time: new Date(a("11:59").getTime() + 30_000) });
  await abrir(page);

  const hueco = tramos(page).nth(1);
  const posterior = tramos(page).nth(3);
  await expect(hueco.getByRole("link", { name: "Reservar" })).toHaveAttribute("href", /hora=12/);
  await expect(hueco).toContainText("Siguiente hueco");

  await page.clock.fastForward(60_000);
  await expect(hueco.getByRole("link", { name: "Reservar" })).toHaveCount(0);
  await expect(hueco).toContainText("Libre");
  await expect(posterior).toContainText("Siguiente hueco");
});

test("[FR-027] al recuperar la pestaña se ajusta en el acto a la hora actual", async ({ page }) => {
  await page.clock.install({ time: a("09:50") });
  await abrir(page);
  const reservar = page.getByRole("link", { name: "Reservar" });
  await expect(reservar).toHaveAttribute("href", /hora=10%3A00/);

  // El equipo ha estado suspendido: cambia la hora sin que se haya ejecutado ningún temporizador.
  await page.clock.setSystemTime(a("15:20"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(reservar).toHaveAttribute("href", /hora=15%3A30/);
});
