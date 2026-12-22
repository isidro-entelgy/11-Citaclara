import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unidad",
          include: ["tests/unidad/**/*.test.ts"],
        },
      },
      {
        test: {
          name: "integracion",
          include: ["tests/integracion/**/*.test.ts"],
          globalSetup: ["tests/integracion/preparacion.ts"],
          // El código probado nunca apunta a la base de desarrollo.
          env: {
            DATABASE_URL: process.env.DATABASE_URL_PRUEBAS ?? "",
            CLAVE_SAL: "sal-solo-para-pruebas",
          },
        },
      },
    ],
  },
});
