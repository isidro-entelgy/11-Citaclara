import { expect, test } from "vitest";
import { entrar, salir, verificarAcceso } from "../../src/servidor/acceso.ts";
import { obtenerAgenda } from "../../src/servidor/agenda.ts";
import { bd } from "../../src/servidor/bd.ts";
import { cambiarEstadoCita } from "../../src/servidor/citas.ts";
import { buscarPacientes, crearPaciente } from "../../src/servidor/pacientes.ts";
import { crearClinica, insertarCita } from "../utilidades/clinica.ts";

const ENTRADA = new Date("2027-01-12T08:00:00.000Z");
const CADUCIDAD = new Date("2027-01-12T20:00:00.000Z");
const alEntrar = () => ENTRADA;

async function accesosDe(clinicaId: string) {
  const [fila] = await bd()<{ total: number }[]>`
    SELECT count(*)::int AS total FROM acceso WHERE clinica_id = ${clinicaId}`;
  return fila?.total;
}

test("[H4-E3] [FR-018] la clave correcta abre un acceso de 12 horas a su clínica", async () => {
  const [una, otra] = [await crearClinica(alEntrar), await crearClinica(alEntrar)];
  for (const clinica of [una, otra]) {
    const resultado = await entrar(clinica.clave, alEntrar);
    if (!resultado.ok) throw new Error(resultado.mensaje);
    expect(resultado.caducaEn).toEqual(CADUCIDAD);
    expect(await verificarAcceso({ idAcceso: resultado.idAcceso, reloj: alEntrar })).toEqual({
      clinicaId: clinica.id,
      caducaEn: CADUCIDAD,
    });
  }
});

test("[H4-E2] una clave incorrecta se rechaza sin crear accesos ni revelar datos", async () => {
  const { id, clave } = await crearClinica(alEntrar);
  for (const erronea of ["", "clave-inventada-0000", clave.slice(0, -1), `${clave}0`]) {
    expect(await entrar(erronea, alEntrar)).toEqual({
      ok: false,
      motivo: "clave_incorrecta",
      mensaje: "La clave no es correcta. Revísala e inténtalo de nuevo.",
    });
  }
  expect(await accesosDe(id)).toBe(1);
});

test("[H4-E4] [SC-008] tras salir, una copia de la cookie no permite ver ni modificar nada", async () => {
  const clinica = await crearClinica(alEntrar);
  const { contexto } = clinica;
  const citaId = await insertarCita(clinica, ENTRADA, new Date("2027-01-12T08:45:00.000Z"));
  const copia = { ...contexto };
  await salir(contexto);

  expect(await verificarAcceso(copia)).toBeNull();
  const rechazo = { ok: false, motivo: "acceso_caducado" };
  expect(await obtenerAgenda(copia, clinica.maria.id, "2027-01-12")).toMatchObject(rechazo);
  expect(await buscarPacientes(copia, "Álvaro")).toMatchObject(rechazo);
  expect(
    await crearPaciente(copia, { nombre: "Eva", telefono: "600 000 002", email: "" }),
  ).toMatchObject(rechazo);
  expect(await cambiarEstadoCita(copia, { citaId, estado: "cancelada" })).toMatchObject(rechazo);
});

test("[H4-E4] repetir la salida, o salir sin acceso, no falla", async () => {
  const { contexto } = await crearClinica(alEntrar);
  await salir(contexto);
  await salir(contexto);
  for (const idAcceso of [undefined, "", "inventado"]) {
    await salir({ idAcceso, reloj: alEntrar });
  }
});

test("[H4-E4] salir solo cierra el acceso propio, no el de otros equipos", async () => {
  const { id, clave, contexto } = await crearClinica(alEntrar);
  const otroEquipo = await entrar(clave, alEntrar);
  if (!otroEquipo.ok) throw new Error(otroEquipo.mensaje);
  await salir(contexto);
  expect(await verificarAcceso({ idAcceso: otroEquipo.idAcceso, reloj: alEntrar })).toMatchObject({
    clinicaId: id,
  });
});
