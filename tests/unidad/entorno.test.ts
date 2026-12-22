import { expect, test } from "vitest";

type Saludo = { texto: string };

test("[D9] Vitest ejecuta TypeScript", () => {
  const saludo = { texto: "hola" } satisfies Saludo;
  expect(saludo.texto).toBe("hola");
});
