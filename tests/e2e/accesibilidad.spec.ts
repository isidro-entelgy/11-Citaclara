import AxeBuilder from "@axe-core/playwright";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { enMadrid, instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import type { EstadoCita } from "../../src/dominio/tipos.ts";
import { bd } from "../../src/servidor/bd.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const DIA_MS = 24 * 60 * 60 * 1000;
const LADO_MINIMO = 44;

/** El martes que queda al menos a una semana, hacia el pasado (-1) o hacia el futuro (1). */
function martes(sentido: 1 | -1): number {
  let dia = Date.now() + sentido * 7 * DIA_MS;
  while (new Date(dia).getUTCDay() !== 2) dia += sentido * DIA_MS;
  return dia;
}
const [PASADO, FUTURO, SABADO] = [martes(-1), martes(1), martes(1) + 4 * DIA_MS].map(
  (dia) => enMadrid(new Date(dia)).fecha,
) as [string, string, string];

let clinica: ClinicaDePrueba;

test.beforeEach(async ({ context, baseURL }) => {
  clinica = await crearClinica();
  const { idAcceso } = clinica.contexto;
  await context.addCookies([{ name: "acceso", value: idAcceso, url: baseURL ?? "" }]);
});

const citaDe = (fecha: string, desde: string, hasta: string, estado: EstadoCita = "reservada") =>
  insertarCita(clinica, instanteEnMadrid(fecha, desde), instanteEnMadrid(fecha, hasta), { estado });
const agendaDe = (fecha: string) => `/agenda?profesional=${clinica.maria.id}&fecha=${fecha}`;
const boton = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Contraste, nombres y estructura (axe), ancho de la página y tamaño de los controles. */
async function comprobarAspecto(page: Page, { lista = false } = {}) {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((x) => x.finished)));
  const axe = new AxeBuilder({ page });
  // Base UI rodea la lista de guardas ocultas que desvían el foco; axe solo las admite en diálogos.
  // Que el foco no se quede en ellas se comprueba aparte, con el tabulador.
  if (lista) axe.exclude("[data-base-ui-focus-guard]");
  const { violations } = await axe
    // Una lista desplegada flota fuera de las zonas de la página. No es un criterio de WCAG.
    .options({ rules: { "target-size": { enabled: true }, region: { enabled: !lista } } })
    .analyze();
  expect(violations).toEqual([]);

  const medidas = await page.evaluate((minimo) => {
    const { scrollWidth, clientWidth } = document.documentElement;
    const controles = [
      ...document.querySelectorAll<HTMLElement>("a[href], button, input, [role=option]"),
    ].filter((e) => e.checkVisibility() && !e.closest("[aria-hidden=true], [inert]"));
    return {
      sobra: scrollWidth - clientWidth,
      total: controles.length,
      pequenos: controles
        .map((e) => ({ e, caja: e.getBoundingClientRect() }))
        // Se admite el redondeo del navegador.
        .filter(({ caja }) => caja.width < minimo - 0.1 || caja.height < minimo - 0.1)
        .map(({ e, caja }) => `${e.outerHTML.slice(0, 120)}: ${caja.width} × ${caja.height}`),
      cortados: controles
        .map((e) => ({ e, caja: e.getBoundingClientRect() }))
        .filter(({ caja }) => caja.left < 0 || caja.right > clientWidth)
        .map(({ e }) => e.outerHTML.slice(0, 120)),
    };
  }, LADO_MINIMO);
  expect(medidas.total).toBeGreaterThan(0);
  expect(medidas).toMatchObject({ sobra: 0, pequenos: [], cortados: [] });
}

/**
 * Recorre la pantalla, o el diálogo abierto, con el tabulador. Cada control debe recibir el foco,
 * distinguirse al tenerlo y quedar a la vista, sin que lo tape la cabecera.
 */
async function comprobarTeclado(page: Page) {
  const total = await page.evaluate(() => {
    const ambito = document.querySelector("[role=dialog]") ?? document;
    const controles = [...ambito.querySelectorAll<HTMLElement>("a[href], button, input")].filter(
      (e) =>
        e.checkVisibility() &&
        !e.matches(":disabled, [aria-disabled=true]") &&
        !e.closest("[aria-hidden=true], [inert]"),
    );
    Object.assign(window, { controles, reposo: new Map(), foco: new Map() });
    if (ambito === document) (document.activeElement as HTMLElement | null)?.blur();
    return controles.length;
  });
  expect(total).toBeGreaterThan(0);

  const vistos = new Set<number>();
  // Un campo de fecha necesita varias pulsaciones: día, mes, año y calendario.
  for (let i = 0; i < total * 2 + 12 && vistos.size < total; i++) {
    await page.keyboard.press("Tab");
    const paso = await page.evaluate(() => {
      const { controles, reposo, foco } = window as unknown as {
        controles: HTMLElement[];
        reposo: Map<number, string>;
        foco: Map<number, string>;
      };
      const estilo = (e: HTMLElement) => {
        const { outlineStyle, outlineWidth, outlineColor, boxShadow } = getComputedStyle(e);
        const contorno = outlineStyle === "none" ? "" : `${outlineWidth} ${outlineColor}`;
        return `${contorno} | ${boxShadow}`;
      };
      const actual = controles.indexOf(document.activeElement as HTMLElement);
      controles.forEach((e, n) => {
        if (n !== actual) reposo.set(n, estilo(e));
        // En el calendario de un campo de fecha, el navegador marca el icono y no el campo.
        else if (e.matches(":focus")) foco.set(n, estilo(e));
      });
      const control = controles[actual];
      if (!control) return { actual, tapado: null };
      const caja = control.getBoundingClientRect();
      const x = caja.left + caja.width / 2;
      const tapado = [caja.top + 2, caja.top + caja.height / 2, caja.bottom - 2].some((y) => {
        const encima = document.elementFromPoint(x, y);
        return !encima || !(control.contains(encima) || encima.contains(control));
      });
      return { actual, tapado: tapado ? control.outerHTML.slice(0, 120) : null };
    });
    expect(paso.tapado).toBeNull();
    if (paso.actual >= 0) vistos.add(paso.actual);
  }

  // El último control solo está en reposo cuando el foco pasa a otro sitio.
  await page.keyboard.press("Shift+Tab");
  const fallos = await page.evaluate(() => {
    const { controles, reposo, foco } = window as unknown as {
      controles: HTMLElement[];
      reposo: Map<number, string>;
      foco: Map<number, string>;
    };
    const texto = (n: number) => controles[n]?.outerHTML.slice(0, 120);
    return {
      sinAlcanzar: controles.flatMap((_, n) => (foco.has(n) ? [] : [texto(n)])),
      sinDistinguir: controles.flatMap((_, n) =>
        foco.has(n) && foco.get(n) === reposo.get(n) ? [texto(n)] : [],
      ),
    };
  });
  expect(fallos).toEqual({ sinAlcanzar: [], sinDistinguir: [] });
}

async function comprobar(page: Page) {
  await comprobarAspecto(page);
  await comprobarTeclado(page);
}

test("[FR-021] [SC-006] la entrada, también con una clave incorrecta", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.goto("/entrar");
  await comprobar(page);
  await page.getByLabel("Clave de la clínica").fill("clave-inventada-0000");
  await boton(page, "Entrar").click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await comprobar(page);
});

test("[FR-021] [SC-006] la agenda con todos los estados, y cerrada", async ({ page }) => {
  await citaDe(PASADO, "09:00", "09:45", "completada");
  await citaDe(PASADO, "10:00", "10:45");
  await citaDe(PASADO, "11:00", "11:45", "cancelada");
  await citaDe(PASADO, "12:00", "12:45", "no_asistida");
  await page.goto(agendaDe(PASADO));
  await expect(boton(page, "No asistida")).toBeVisible();
  await comprobar(page);

  await citaDe(FUTURO, "10:00", "10:45");
  await citaDe(FUTURO, "12:00", "12:45");
  await page.goto(agendaDe(FUTURO));
  await expect(page.getByText("Siguiente hueco")).toBeVisible();
  await comprobar(page);

  await page.goto(agendaDe(SABADO));
  await expect(page.getByText("La clínica está cerrada")).toBeVisible();
  await comprobar(page);
});

for (const [accion, confirmar] of [
  ["Completada", "Marcar como completada"],
  ["No asistida", "Marcar como no asistida"],
  ["Cancelar cita", "Sí, cancelar la cita"],
] as const) {
  test(`[FR-021] [SC-006] la confirmación de «${accion}», también rechazada`, async ({ page }) => {
    const id = await citaDe(PASADO, "10:00", "10:45");
    await page.goto(agendaDe(PASADO));
    await boton(page, accion).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await comprobar(page);

    await bd()`UPDATE cita SET estado = 'completada' WHERE id = ${id}`;
    await boton(page, confirmar).click();
    await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
    await comprobar(page);
  });
}

test("[FR-021] [SC-006] el alta vacía, también al registrarla", async ({ page }) => {
  await page.goto("/citas/nueva");
  await comprobar(page);

  await boton(page, "Registrar cita").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Elige un profesional.");
  await comprobar(page);
});

test("[FR-021] [SC-006] las listas desplegables del alta", async ({ page }) => {
  await page.goto(`/citas/nueva?profesional=${clinica.maria.id}&fecha=${FUTURO}&hora=10:00`);
  for (const campo of ["Profesional", "Servicio", "Hora"]) {
    await page.getByRole("combobox", { name: campo }).click();
    await expect(page.getByRole("option").first()).toBeVisible();
    await comprobarAspecto(page, { lista: true });
    if (campo === "Servicio") await page.getByRole("option").first().click();
    else await page.keyboard.press(campo === "Hora" ? "Tab" : "Escape");
    await expect(page.getByRole("option")).toHaveCount(0);
    const oculto = () =>
      page.evaluate(() => !!document.activeElement?.closest("[aria-hidden=true]"));
    await expect.poll(oculto).toBe(false);
  }
});

test("[FR-021] [SC-006] el alta buscando un paciente, y completa pero rechazada", async ({
  page,
}) => {
  await citaDe(FUTURO, "10:00", "10:45");
  await page.goto(`/citas/nueva?profesional=${clinica.maria.id}&fecha=${FUTURO}&hora=10:00`);
  await page.getByRole("combobox", { name: "Servicio" }).click();
  await page.getByRole("option").first().click();
  await page.getByLabel("Buscar por nombre o teléfono").fill("alvaro");
  await expect(page.getByRole("button", { name: "Álvaro Núñez" })).toBeVisible();
  await comprobar(page);

  await page.getByRole("button", { name: "Álvaro Núñez" }).click();
  await boton(page, "Registrar cita").click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("María ya tiene una cita");
  await comprobar(page);
});

test("[FR-021] [SC-006] la ficha nueva, también con un dato que falta", async ({ page }) => {
  await page.goto("/citas/nueva");
  await boton(page, "Nuevo paciente").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await comprobar(page);
  await boton(page, "Guardar ficha").click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await comprobar(page);
});

test("[FR-021] el aviso de fallo inesperado", async ({ page }) => {
  await page.goto(agendaDe(FUTURO));
  // Se estropean las horas de la respuesta para que la página no se pueda mostrar.
  await page.route("**/agenda?**", async (ruta) => {
    const respuesta = await ruta.fetch();
    const texto = await respuesta.text();
    await ruta.fulfill({ response: respuesta, body: texto.replace(/\$D20[^"]+/g, "$Dninguna") });
  });
  await page.getByRole("link", { name: "Día siguiente" }).click();
  await expect(page.getByRole("heading", { name: "Algo no ha ido bien" })).toBeVisible();
  await comprobar(page);
});

/** Pulsa el tabulador hasta llegar a un control, como haría una persona sin ratón. */
async function llegarA(page: Page, control: Locator) {
  await expect(control).toBeVisible();
  for (let i = 0; i < 80; i++) {
    if (await control.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  await expect(control).toBeFocused();
}

test("[SC-006] [FR-021] entrar, consultar, reservar, cancelar y salir solo con el teclado", async ({
  page,
  context,
}) => {
  await context.clearCookies();
  await page.goto("/entrar");
  await llegarA(page, page.getByLabel("Clave de la clínica"));
  await page.keyboard.type(clinica.clave);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/agenda");

  await llegarA(page, page.getByRole("link", { name: "María" }));
  await page.keyboard.press("Enter");
  const titulo = page.getByRole("heading", { level: 1 });
  await expect(titulo).toContainText("María");

  // El siguiente día laborable está, como mucho, a tres días.
  const reservar = page.getByRole("link", { name: "Reservar" });
  for (let i = 0; i < 3; i++) {
    const antes = await titulo.textContent();
    await llegarA(page, page.getByRole("link", { name: "Día siguiente" }));
    await page.keyboard.press("Enter");
    await expect(titulo).not.toHaveText(antes ?? "");
    if ((await page.getByText("La clínica está cerrada").count()) === 0) break;
  }
  await llegarA(page, reservar);
  await page.keyboard.press("Enter");

  await llegarA(page, page.getByRole("combobox", { name: "Servicio" }));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("option", { name: "Sesión de fisioterapia" })).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("combobox", { name: "Servicio" })).toContainText("Sesión");
  await llegarA(page, page.getByLabel("Buscar por nombre o teléfono"));
  await page.keyboard.type("alvaro");
  await llegarA(page, page.getByRole("button", { name: "Álvaro Núñez" }));
  await page.keyboard.press("Enter");
  await expect(boton(page, "Cambiar paciente")).toBeFocused();
  await llegarA(page, boton(page, "Registrar cita"));
  await page.keyboard.press("Enter");

  await expect(page).toHaveURL(/\/agenda\?/);
  await llegarA(page, boton(page, "Cancelar cita"));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await llegarA(page, boton(page, "Sí, cancelar la cita"));
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "No ocupan tiempo" })).toContainText("Cancelada");

  await llegarA(page, boton(page, "Salir"));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/entrar");
});
