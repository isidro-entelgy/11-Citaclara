import { expect, test } from "vitest";
import { crearAcceso, huellaDeClave, verificarAcceso } from "../../src/servidor/acceso.ts";
import { bd } from "../../src/servidor/bd.ts";
import { crearClinica } from "../utilidades/clinica.ts";

const ENTRADA = new Date("2027-01-12T08:00:00.000Z");
const CADUCIDAD = new Date("2027-01-12T20:00:00.000Z");
const alEntrar = () => ENTRADA;

test("[FR-018] un acceso recién creado es válido y pertenece a su clínica", async () => {
  const [una, otra] = [await crearClinica(alEntrar), await crearClinica(alEntrar)];

  expect(await verificarAcceso(una.contexto)).toEqual({ clinicaId: una.id, caducaEn: CADUCIDAD });
  expect(await verificarAcceso(otra.contexto)).toEqual({ clinicaId: otra.id, caducaEn: CADUCIDAD });
});

test("[FR-018] caduca exactamente a las 12 horas y usarlo no lo prolonga", async () => {
  const { contexto, id } = await crearClinica(alEntrar);
  const alas = (instante: Date) => verificarAcceso({ ...contexto, reloj: () => instante });
  const casi = new Date(CADUCIDAD.getTime() - 1);

  expect(await alas(casi)).toEqual({ clinicaId: id, caducaEn: CADUCIDAD });
  expect(await alas(CADUCIDAD)).toBeNull();
  expect(await alas(new Date(CADUCIDAD.getTime() + 1))).toBeNull();
});

test("[FR-018] sin identificador, o con uno desconocido, no hay acceso", async () => {
  for (const idAcceso of [undefined, "", "inventado"]) {
    expect(await verificarAcceso({ idAcceso, reloj: alEntrar })).toBeNull();
  }
});

test("[FR-018] cada acceso es distinto y la base solo guarda su huella", async () => {
  const { id, contexto } = await crearClinica(alEntrar);
  const { idAcceso, caducaEn } = await crearAcceso(id, alEntrar);
  expect(idAcceso).not.toBe(contexto.idAcceso);
  expect(caducaEn).toEqual(CADUCIDAD);

  const filas = await bd()<{ huella: Buffer }[]>`
    SELECT huella FROM acceso WHERE clinica_id = ${id}`;
  expect(filas).toHaveLength(2);
  for (const { huella } of filas) {
    expect(huella).toHaveLength(32);
    expect([huella.toString("utf8"), huella.toString("base64url")]).not.toContain(idAcceso);
  }
});

test("[FR-018] la huella de una clave es estable, distinta para cada clave y no la contiene", async () => {
  const huella = await huellaDeClave("clave-de-prueba-1");
  expect(await huellaDeClave("clave-de-prueba-1")).toEqual(huella);
  expect(await huellaDeClave("clave-de-prueba-2")).not.toEqual(huella);
  expect(huella.toString("utf8")).not.toContain("clave-de-prueba-1");
});
