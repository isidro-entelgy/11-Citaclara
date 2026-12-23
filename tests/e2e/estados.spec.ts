import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { enMadrid, instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import { bd } from "../../src/servidor/bd.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const DIA_MS = 24 * 60 * 60 * 1000;

/** El martes que queda al menos a una semana, hacia el pasado (-1) o hacia el futuro (1). */
function martes(sentido: 1 | -1): string {
  let dia = Date.now() + sentido * 7 * DIA_MS;
  while (new Date(dia).getUTCDay() !== 2) dia += sentido * DIA_MS;
  return enMadrid(new Date(dia)).fecha;
}
const [PASADO, FUTURO] = [martes(-1), martes(1)];

let clinica: ClinicaDePrueba;

test.beforeEach(async ({ context, baseURL }) => {
  clinica = await crearClinica();
  const { idAcceso } = clinica.contexto;
  await context.addCookies([{ name: "acceso", value: idAcceso, url: baseURL }]);
});

const citaDe = (fecha: string) =>
  insertarCita(clinica, instanteEnMadrid(fecha, "10:00"), instanteEnMadrid(fecha, "10:45"));
const abrir = (page: Page, fecha: string) =>
  page.goto(`/agenda?profesional=${clinica.maria.id}&fecha=${fecha}`);
const tramos = (page: Page) =>
  page.getByRole("list", { name: "Horas del día" }).getByRole("listitem");
const aparte = (page: Page) =>
  page.getByRole("region", { name: "No ocupan tiempo" }).getByRole("listitem");
const boton = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function estadoDe(id: string) {
  const [fila] = await bd()`SELECT estado FROM cita WHERE id = ${id}`;
  return fila?.estado;
}

test("[H3-E1] completada: el intervalo sigue ocupado y ya no ofrece acciones", async ({ page }) => {
  const id = await citaDe(PASADO);
  await abrir(page, PASADO);
  await boton(page, "Completada").click();

  const dialogo = page.getByRole("dialog", { name: "¿Marcar la cita como completada?" });
  for (const texto of ["Álvaro Núñez", "10:00", "10:45", "Completada", "No se podrá deshacer"]) {
    await expect(dialogo).toContainText(texto);
  }
  await dialogo.getByRole("button", { name: "Marcar como completada" }).click();

  await expect(dialogo).toBeHidden();
  await expect(tramos(page)).toHaveCount(3);
  await expect(tramos(page).nth(1)).toContainText("Completada");
  await expect(tramos(page).nth(1).getByRole("button")).toHaveCount(0);
  // El foco pasa a la cita, que ya muestra su nuevo estado.
  await expect(tramos(page).nth(1).getByRole("article")).toBeFocused();
  expect(await estadoDe(id)).toBe("completada");
});

test("[H3-E2] [H3-E4] [H3-E7] [FR-014] una cita futura solo se puede cancelar, y libera el hueco", async ({
  page,
}) => {
  const id = await citaDe(FUTURO);
  await abrir(page, FUTURO);
  await expect(tramos(page)).toHaveCount(3);
  await expect(tramos(page).nth(1).getByRole("button")).toHaveText(["Cancelar cita"]);

  await boton(page, "Cancelar cita").click();
  const dialogo = page.getByRole("dialog", { name: "¿Cancelar la cita?" });
  await dialogo.getByRole("button", { name: "Sí, cancelar la cita" }).click();

  await expect(tramos(page)).toHaveCount(1);
  await expect(tramos(page)).toContainText("Libre");
  await expect(aparte(page).getByText("Cancelada", { exact: true })).toBeVisible();
  await expect(aparte(page).getByRole("button")).toHaveCount(0);
  await expect(aparte(page).getByRole("article")).toBeFocused();
  expect(await estadoDe(id)).toBe("cancelada");
});

test("[H3-E3] no asistida: deja de ocupar tiempo", async ({ page }) => {
  const id = await citaDe(PASADO);
  await abrir(page, PASADO);
  await boton(page, "No asistida").click();
  await page.getByRole("button", { name: "Marcar como no asistida" }).click();

  await expect(aparte(page)).toContainText("No asistida");
  await expect(tramos(page)).toHaveCount(1);
  expect(await estadoDe(id)).toBe("no_asistida");
});

test("[H3-E6] [FR-017] si no se confirma, la cita sigue reservada", async ({ page }) => {
  const id = await citaDe(FUTURO);
  await abrir(page, FUTURO);
  const dialogo = page.getByRole("dialog");

  await boton(page, "Cancelar cita").click();
  await dialogo.getByRole("button", { name: "Volver" }).click();
  await expect(dialogo).toBeHidden();
  await expect(boton(page, "Cancelar cita")).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(dialogo).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialogo).toBeHidden();

  await expect(tramos(page).nth(1)).toContainText("Reservada");
  expect(await estadoDe(id)).toBe("reservada");
});

test("[H3-E5] [RN4] si otra persona la cambió antes, lo explica y actualiza la agenda", async ({
  page,
}) => {
  const id = await citaDe(FUTURO);
  await abrir(page, FUTURO);
  await boton(page, "Cancelar cita").click();
  await bd()`UPDATE cita SET estado = 'completada' WHERE id = ${id}`;

  const dialogo = page.getByRole("dialog");
  await dialogo.getByRole("button", { name: "Sí, cancelar la cita" }).click();
  await expect(dialogo.getByRole("alert")).toContainText(
    "Esta cita ya no está reservada y no se puede cambiar.",
  );
  await expect(dialogo.getByRole("button", { name: "Sí, cancelar la cita" })).toHaveCount(0);
  await dialogo.getByRole("button", { name: "Volver" }).click();
  await expect(tramos(page).nth(1)).toContainText("Completada");
  expect(await estadoDe(id)).toBe("completada");
});

test("[FR-018] si el acceso ha caducado, no cambia nada y pide la clave", async ({ page }) => {
  const id = await citaDe(FUTURO);
  await abrir(page, FUTURO);
  await boton(page, "Cancelar cita").click();
  await bd()`UPDATE acceso SET caduca_en = now() WHERE clinica_id = ${clinica.id}`;
  await page.getByRole("button", { name: "Sí, cancelar la cita" }).click();
  await expect(page).toHaveURL("/entrar");
  expect(await estadoDe(id)).toBe("reservada");
});

test("[FR-027] [FR-016] al llegar la hora de inicio aparecen «Completada» y «No asistida»", async ({
  page,
}) => {
  await citaDe(FUTURO);
  const inicio = instanteEnMadrid(FUTURO, "10:00").getTime();
  await page.clock.install({ time: new Date(inicio - 30_000) });
  await abrir(page, FUTURO);
  await expect(tramos(page).nth(1).getByRole("button")).toHaveText(["Cancelar cita"]);

  await page.clock.fastForward(60_000);
  await expect(tramos(page).nth(1).getByRole("button")).toHaveText([
    "Completada",
    "No asistida",
    "Cancelar cita",
  ]);
});

test("[FR-021] las acciones y su confirmación son accesibles y caben en la pantalla", async ({
  page,
}) => {
  const comprobar = async () => {
    await page.evaluate(() => Promise.all(document.getAnimations().map((x) => x.finished)));
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sobra).toBe(0);
  };
  await citaDe(PASADO);
  await abrir(page, PASADO);
  await expect(boton(page, "No asistida")).toBeVisible();
  await comprobar();
  await boton(page, "No asistida").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await comprobar();
});
