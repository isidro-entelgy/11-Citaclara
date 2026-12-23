import { randomUUID } from "node:crypto";
import { beforeEach, expect, test } from "vitest";
import { instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import { obtenerAgenda } from "../../src/servidor/agenda.ts";
import { crearCita } from "../../src/servidor/citas.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const MARTES = "2027-01-12";
const a = (hora: string, fecha = MARTES) => instanteEnMadrid(fecha, hora);

let clinica: ClinicaDePrueba;

beforeEach(async () => {
  clinica = await crearClinica(() => a("08:00"));
});

async function agenda(fecha = MARTES, profesionalId = clinica.maria.id) {
  const resultado = await obtenerAgenda(clinica.contexto, profesionalId, fecha);
  if (!resultado.ok) throw new Error(resultado.mensaje);
  return resultado.agenda;
}

test("[H2-E1] [FR-009] [FR-010] muestra en orden cada cita y cada hueco", async () => {
  const deLucia = { profesionalId: clinica.lucia.id, servicioId: clinica.nutricion.id };
  const segunda = await insertarCita(clinica, a("11:00"), a("11:45"), {
    ...deLucia,
    estado: "completada",
  });
  const primera = await insertarCita(clinica, a("10:00"), a("10:30"), deLucia);
  await insertarCita(clinica, a("13:00"), a("13:45"));

  const comun = {
    canceladaDesde: null,
    paciente: "Álvaro Núñez",
    servicio: "Consulta de nutrición",
  };
  expect(await agenda(MARTES, clinica.lucia.id)).toEqual({
    profesional: clinica.lucia,
    fecha: MARTES,
    cerrada: false,
    citas: [
      { id: primera, inicio: a("10:00"), fin: a("10:30"), estado: "reservada", ...comun },
      { id: segunda, inicio: a("11:00"), fin: a("11:45"), estado: "completada", ...comun },
    ],
    huecos: [
      { inicio: a("09:00"), fin: a("10:00"), propuesta: a("09:00") },
      { inicio: a("10:30"), fin: a("11:00"), propuesta: a("10:30") },
      { inicio: a("11:45"), fin: a("20:00"), propuesta: a("11:45") },
    ],
    noOcupan: [],
  });
});

test("[H2-E4] [FR-013] la hora propuesta depende de la hora actual", async () => {
  await insertarCita(clinica, a("09:00"), a("11:00"));
  clinica.contexto.reloj = () => a("12:07");
  expect((await agenda()).huecos).toEqual([
    { inicio: a("11:00"), fin: a("20:00"), propuesta: a("12:15") },
  ]);
});

test("[H2-E5] [FR-012] las canceladas y no asistidas van aparte y no ocupan tiempo", async () => {
  await insertarCita(clinica, a("12:00"), a("12:45"), { estado: "no_asistida" });
  await insertarCita(clinica, a("10:00"), a("10:45"), { estado: "cancelada" });
  const nueva = await insertarCita(clinica, a("10:00"), a("10:45"));

  const { citas, noOcupan, huecos } = await agenda();
  expect(citas.map((c) => c.id)).toEqual([nueva]);
  expect(noOcupan.map((c) => [c.estado, c.inicio])).toEqual([
    ["cancelada", a("10:00")],
    ["no_asistida", a("12:00")],
  ]);
  expect(huecos.map((h) => [h.inicio, h.fin])).toEqual([
    [a("09:00"), a("10:00")],
    [a("10:45"), a("20:00")],
  ]);
});

test("[H2-E7] [RN9] [FR-012] cada cancelada llega con su canal y ninguna ocupa tiempo", async () => {
  const canales = ["recepcion", "portal", "email"] as const;
  for (const [i, canceladaDesde] of canales.entries()) {
    const inicio = a(`1${i}:00`);
    const fin = a(`1${i}:45`);
    await insertarCita(clinica, inicio, fin, { estado: "cancelada", canceladaDesde });
  }
  const { citas, noOcupan, huecos } = await agenda();
  expect(citas).toEqual([]);
  expect(noOcupan.map((c) => c.canceladaDesde)).toEqual(canales);
  expect(huecos.map((h) => [h.inicio, h.fin])).toEqual([[a("09:00"), a("20:00")]]);
});

test("[H2-E6] [FR-011] en fin de semana está cerrada y no hay huecos", async () => {
  for (const fecha of ["2027-01-16", "2027-01-17"]) {
    expect(await agenda(fecha)).toMatchObject({ cerrada: true, citas: [], huecos: [] });
  }
});

test.each([MARTES, "2026-03-29", "2026-10-25"])(
  "[FR-008] el día %s va de medianoche a medianoche en Madrid",
  async (fecha) => {
    const [anterior, siguiente] = {
      [MARTES]: ["2027-01-11", "2027-01-13"],
      "2026-03-29": ["2026-03-28", "2026-03-30"],
      "2026-10-25": ["2026-10-24", "2026-10-26"],
    }[fecha] as [string, string];
    await insertarCita(clinica, a("23:45", anterior), a("00:00", fecha));
    const primera = await insertarCita(clinica, a("00:00", fecha), a("00:15", fecha));
    const ultima = await insertarCita(clinica, a("23:45", fecha), a("00:00", siguiente));
    await insertarCita(clinica, a("00:00", siguiente), a("00:15", siguiente));

    expect((await agenda(fecha)).citas.map((c) => c.id)).toEqual([primera, ultima]);
  },
);

test("[FR-014] una cita recién creada aparece en la siguiente lectura", async () => {
  expect((await agenda()).citas).toEqual([]);
  await crearCita(clinica.contexto, {
    profesionalId: clinica.maria.id,
    servicioId: clinica.fisioterapia.id,
    pacienteId: clinica.paciente.id,
    fecha: MARTES,
    hora: "10:00",
  });
  expect((await agenda()).citas).toMatchObject([{ inicio: a("10:00"), fin: a("10:45") }]);
});

test("[FR-019] no se ve la agenda de un profesional de otra clínica", async () => {
  const otra = await crearClinica(clinica.contexto.reloj);
  await insertarCita(otra, a("10:00"), a("10:45"));
  for (const id of [otra.maria.id, randomUUID(), "no-es-un-identificador"]) {
    expect(await obtenerAgenda(clinica.contexto, id, MARTES)).toMatchObject({
      ok: false,
      motivo: "no_encontrado",
    });
  }
  expect((await agenda()).citas).toEqual([]);
});

test("[FR-008] rechaza una fecha que no existe", async () => {
  expect(await obtenerAgenda(clinica.contexto, clinica.maria.id, "2027-02-30")).toMatchObject({
    motivo: "datos_no_validos",
    campo: "fecha",
  });
});

test("[FR-018] sin acceso vigente no se ve la agenda", async () => {
  const sinAcceso = { ...clinica.contexto, idAcceso: undefined };
  expect(await obtenerAgenda(sinAcceso, clinica.maria.id, MARTES)).toMatchObject({
    ok: false,
    motivo: "acceso_caducado",
  });
});
