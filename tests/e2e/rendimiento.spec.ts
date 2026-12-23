import { expect, type Page, test } from "@playwright/test";
import { cargarDemo } from "../../src/demo/cargar.ts";
import { ID_CLINICA } from "../../src/demo/generador.ts";
import { enMadrid } from "../../src/dominio/tiempo.ts";
import { crearAcceso } from "../../src/servidor/acceso.ts";
import { bd } from "../../src/servidor/bd.ts";

const LIMITE_MS = 2000;
const REPETICIONES = 5;

// Se ejecuta en un proyecto propio, cuando han terminado los demás, para medir sin otra carga.
test.describe.configure({ mode: "default" });

type Jornada = { profesionalId: string; dia: Date; citas: number };

/** Las jornadas con más citas de la demostración, de más a menos. */
async function jornadas(): Promise<Jornada[]> {
  return bd()<Jornada[]>`
    SELECT profesional_id AS "profesionalId", min(inicio) AS dia, count(*)::int AS citas
    FROM cita
    WHERE clinica_id = ${ID_CLINICA}
    GROUP BY profesional_id, (inicio AT TIME ZONE 'Europe/Madrid')::date
    ORDER BY citas DESC, dia, "profesionalId"
    LIMIT ${REPETICIONES}`;
}

/** Tiempo hasta ver todas las citas de la jornada. */
async function medir(page: Page, citas: number, abrir: () => Promise<unknown>): Promise<number> {
  const comienzo = performance.now();
  await abrir();
  await page.waitForFunction(
    (total) => document.querySelectorAll('article[id^="cita-"]').length === total,
    citas,
  );
  return performance.now() - comienzo;
}

test.beforeEach(async ({ context, baseURL }) => {
  await cargarDemo(bd(), {
    clave: "clave-de-prueba-eleva",
    fecha: enMadrid(new Date()).fecha,
    semilla: "eleva",
  });
  const { idAcceso } = await crearAcceso(ID_CLINICA, () => new Date());
  await context.addCookies([{ name: "acceso", value: idAcceso, url: baseURL ?? "" }]);
});

for (const [pantalla, viewport] of Object.entries({
  "1366 px": { width: 1366, height: 768 },
  "360 px": { width: 360, height: 800 },
})) {
  test(`[SC-005] la agenda de un día aparece en menos de 2 segundos a ${pantalla}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const [total] = await bd()`
      SELECT count(*)::int AS citas FROM cita WHERE clinica_id = ${ID_CLINICA}`;
    // 3 profesionales, 40 días laborables con 4 citas como mínimo y 10 más con 3.
    expect(total?.citas).toBeGreaterThanOrEqual(3 * (40 * 4 + 10 * 3));

    const tiempos: number[] = [];
    for (const { profesionalId, dia, citas } of await jornadas()) {
      const ruta = `/agenda?profesional=${profesionalId}&fecha=${enMadrid(dia).fecha}`;
      tiempos.push(await medir(page, citas, () => page.goto(ruta)));

      // También al llegar desde otro día, sin cargar la página entera.
      await page.getByRole("link", { name: "Día anterior" }).click();
      await expect(page).not.toHaveURL(ruta);
      tiempos.push(
        await medir(page, citas, async () => {
          await page.getByRole("link", { name: "Día siguiente" }).click();
          await page.waitForURL(ruta);
        }),
      );
    }
    const peor = Math.max(...tiempos);
    console.log(`[SC-005] ${pantalla}: la más lenta de ${tiempos.length}, ${Math.round(peor)} ms`);
    expect(tiempos).toHaveLength(2 * REPETICIONES);
    expect(peor).toBeLessThan(LIMITE_MS);
  });
}
