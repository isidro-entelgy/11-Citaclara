import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { enMadrid, instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import { bd } from "../../src/servidor/bd.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const DOCE_HORAS_MS = 12 * 60 * 60 * 1000;
const DIA_MS = 2 * DOCE_HORAS_MS;

/** Un martes futuro, para que las pruebas no dependan del día en que se ejecutan. */
const FECHA = (() => {
  let dia = Date.now() + 7 * DIA_MS;
  while (new Date(dia).getUTCDay() !== 2) dia += DIA_MS;
  return enMadrid(new Date(dia)).fecha;
})();

let clinica: ClinicaDePrueba;

test.beforeEach(async () => {
  clinica = await crearClinica();
  await insertarCita(clinica, instanteEnMadrid(FECHA, "10:00"), instanteEnMadrid(FECHA, "10:45"));
});

const campo = (page: Page) => page.getByLabel("Clave de la clínica");
const boton = (page: Page) => page.getByRole("button", { name: "Entrar" });
const paciente = (page: Page) => page.getByText("Álvaro Núñez");

async function entrar(page: Page) {
  await page.goto("/entrar");
  await campo(page).fill(clinica.clave);
  await boton(page).click();
  await expect(page).toHaveURL("/agenda");
}

async function abrirDia(page: Page) {
  await page.goto(`/agenda?profesional=${clinica.maria.id}&fecha=${FECHA}`);
  await expect(paciente(page)).toBeVisible();
}

const anularAcceso = () => bd()`DELETE FROM acceso WHERE clinica_id = ${clinica.id}`;

async function pideLaClave(page: Page) {
  await expect(page).toHaveURL("/entrar");
  await expect(campo(page)).toBeVisible();
  await expect(paciente(page)).toHaveCount(0);
}

test("[H4-E1] sin haber entrado, se pide la clave y no se envía ningún dato", async ({ page }) => {
  for (const ruta of [`/agenda?profesional=${clinica.maria.id}&fecha=${FECHA}`, "/citas/nueva"]) {
    await page.goto(ruta);
    await pideLaClave(page);
    const contenido = await page.content();
    for (const dato of ["Álvaro", "María", "Clínica de prueba"]) {
      expect(contenido).not.toContain(dato);
    }
  }
  await expect(page.getByRole("button", { name: "Salir" })).toHaveCount(0);
});

test("[H4-E2] una clave incorrecta se rechaza con un mensaje claro y se puede reintentar", async ({
  page,
}) => {
  await page.goto("/entrar");
  await campo(page).fill("clave-inventada-0000");
  await boton(page).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "La clave no es correcta. Revísala e inténtalo de nuevo.",
  );
  await expect(campo(page)).toBeFocused();
  await expect(page).toHaveURL("/entrar");

  await campo(page).fill(clinica.clave);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/agenda");
});

test("[H4-E3] [FR-018] la clave correcta abre la agenda de su clínica con un acceso protegido", async ({
  page,
  context,
}) => {
  await entrar(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Jorge");

  const cookie = (await context.cookies()).find((c) => c.name === "acceso");
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Lax", secure: true, path: "/" });
  const dura = (cookie?.expires ?? 0) * 1000 - Date.now();
  expect(dura).toBeGreaterThan(DOCE_HORAS_MS - 60_000);
  expect(dura).toBeLessThanOrEqual(DOCE_HORAS_MS);

  await abrirDia(page);
});

test("[H4-E4] «Salir» pide la clave y ni volver atrás ni copiar la cookie enseñan datos", async ({
  page,
  context,
}) => {
  await entrar(page);
  await abrirDia(page);
  await page.getByRole("link", { name: "Reservar" }).first().click();
  await expect(page.getByRole("heading", { name: "Nueva cita" })).toBeVisible();
  const copia = await context.cookies();

  // «Salir» está siempre visible, también al rellenar un alta.
  await page.getByRole("button", { name: "Salir" }).click();
  await pideLaClave(page);
  expect((await context.cookies()).find((c) => c.name === "acceso")).toBeUndefined();

  await page.goBack();
  await pideLaClave(page);

  await context.addCookies(copia);
  await page.goto(`/agenda?profesional=${clinica.maria.id}&fecha=${FECHA}`);
  await pideLaClave(page);
});

test("[H4-E4] a las 12 horas, la página abierta retira los datos y pide la clave", async ({
  page,
}) => {
  await page.clock.install();
  await entrar(page);
  await abrirDia(page);
  await page.clock.fastForward(DOCE_HORAS_MS - 5 * 60_000);
  await expect(paciente(page)).toBeVisible();

  await anularAcceso();
  await page.clock.fastForward(5 * 60_000);
  await pideLaClave(page);
  await page.goBack();
  await pideLaClave(page);
});

test("[H4-E4] al recuperar la pestaña comprueba el acceso", async ({ page }) => {
  await entrar(page);
  await abrirDia(page);
  const recuperar = () =>
    page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

  const comprobado = page.waitForResponse((r) => r.request().method() === "POST");
  await recuperar();
  await comprobado;
  await expect(paciente(page)).toBeVisible();

  await anularAcceso();
  await recuperar();
  await pideLaClave(page);
});

test("[H4-E4] al volver a un día ya visto comprueba el acceso", async ({ page }) => {
  await entrar(page);
  await abrirDia(page);
  await page.getByRole("link", { name: "Reservar" }).first().click();
  await expect(page.getByRole("heading", { name: "Nueva cita" })).toBeVisible();

  await page.goBack();
  await expect(paciente(page)).toBeVisible();
  await page.goForward();
  await expect(page.getByRole("heading", { name: "Nueva cita" })).toBeVisible();

  await anularAcceso();
  await page.goBack();
  await pideLaClave(page);
});

test("[H4-E4] una página que el navegador guardó entera se vuelve a pedir", async ({ page }) => {
  await entrar(page);
  await abrirDia(page);
  await anularAcceso();
  // Playwright desactiva esa memoria del navegador: se simula su aviso.
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );
  await pideLaClave(page);
});

test("[FR-021] la entrada es accesible y cabe en la pantalla", async ({ page }) => {
  const comprobar = async () => {
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sobra).toBe(0);
  };
  await page.goto("/entrar");
  await comprobar();
  await boton(page).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await comprobar();

  await entrar(page);
  await comprobar();
});
