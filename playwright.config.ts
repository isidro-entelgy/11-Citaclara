import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const PUERTO = 3100;
const RENDIMIENTO = "rendimiento.spec.ts";

// Ni las pruebas ni la aplicación que arrancan apuntan a la base de desarrollo.
process.env.DATABASE_URL = process.env.DATABASE_URL_PRUEBAS ?? "";
process.env.CLAVE_SAL = "sal-solo-para-pruebas";

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/preparacion.ts",
  // Incluye el arranque del navegador, que en Windows puede tardar más de 10 segundos. Cada
  // comprobación conserva su límite de 5, así que una pantalla lenta sigue haciendo fallar el test.
  timeout: 60_000,
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    locale: "es-ES",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "portatil",
      testIgnore: RENDIMIENTO,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } },
    },
    {
      name: "movil",
      testIgnore: RENDIMIENTO,
      use: { ...devices["Desktop Chrome"], viewport: { width: 360, height: 800 }, hasTouch: true },
    },
    {
      // Va después de los demás para medir sin otra carga en el equipo. Prueba ambos tamaños.
      name: "rendimiento",
      testMatch: RENDIMIENTO,
      dependencies: ["portatil", "movil"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: `npm run build && npm run start -- --port ${PUERTO}`,
    port: PUERTO,
    reuseExistingServer: false,
    timeout: 240_000,
  },
});
