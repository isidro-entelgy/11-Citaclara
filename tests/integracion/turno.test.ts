import { expect, test } from "vitest";
import { bd } from "../../src/servidor/bd.ts";
import { conTurno } from "../../src/servidor/turno.ts";
import { crearClinica } from "../utilidades/clinica.ts";

test("[RN1] quien escribe en la agenda de un profesional espera a que termine el anterior", async () => {
  const { id, maria } = await crearClinica();
  const pasos: string[] = [];
  const escribir = (nombre: string) =>
    conTurno(id, maria.id, async (tx) => {
      pasos.push(`empieza ${nombre}`);
      await tx`SELECT pg_sleep(0.05)`;
      pasos.push(`termina ${nombre}`);
    });

  await Promise.all([escribir("A"), escribir("B"), escribir("C")]);

  expect(pasos).toHaveLength(6);
  for (let i = 0; i < pasos.length; i += 2) {
    expect(pasos[i + 1]).toBe(pasos[i]?.replace("empieza", "termina"));
  }
});

test("[FR-019] no da turno a un profesional de otra clínica", async () => {
  const [una, otra] = [await crearClinica(), await crearClinica()];
  let escrito = false;
  const resultado = await conTurno(una.id, otra.maria.id, async () => {
    escrito = true;
  });
  expect(resultado).toMatchObject({ ok: false, motivo: "no_encontrado" });
  expect(escrito).toBe(false);
});

test("[RN1] si la escritura falla, no queda nada a medias y el turno se libera", async () => {
  const { id, maria } = await crearClinica();
  await expect(
    conTurno(id, maria.id, async (tx) => {
      await tx`UPDATE profesional SET nombre = 'Otra' WHERE id = ${maria.id}`;
      throw new Error("fallo");
    }),
  ).rejects.toThrow("fallo");

  const [fila] = await bd()`SELECT nombre FROM profesional WHERE id = ${maria.id}`;
  expect(fila).toEqual({ nombre: "María" });
  expect(await conTurno(id, maria.id, async (_tx, { nombre }) => nombre)).toBe("María");
});
