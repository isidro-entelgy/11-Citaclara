import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, test } from "vitest";
import { ofrece } from "../../src/dominio/reglas-cita.ts";
import { instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import { bd } from "../../src/servidor/bd.ts";
import { obtenerCatalogo } from "../../src/servidor/catalogo.ts";
import { crearCita } from "../../src/servidor/citas.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const HOY = "2027-01-11";
const MANANA = "2027-01-12";
const a = (hora: string) => instanteEnMadrid(MANANA, hora);

let clinica: ClinicaDePrueba;

beforeEach(async () => {
  clinica = await crearClinica(() => instanteEnMadrid(HOY, "12:00"));
});

type Datos = Parameters<typeof crearCita>[1];

const reservar = (hora: string, cambios: Partial<Datos> = {}) =>
  crearCita(clinica.contexto, {
    profesionalId: clinica.maria.id,
    servicioId: clinica.fisioterapia.id,
    pacienteId: clinica.paciente.id,
    fecha: MANANA,
    hora,
    ...cambios,
  });

async function contarCitas(): Promise<number> {
  const [fila] = await bd()<{ total: number }[]>`
    SELECT count(*)::int AS total FROM cita WHERE clinica_id = ${clinica.id}`;
  return fila?.total ?? 0;
}

const OCUPADA = {
  ok: false,
  motivo: "hueco_ocupado",
  mensaje: "María ya tiene una cita a esa hora. Elige otra hora.",
};

test("[H1-E1] [RN3] [RN4] la cita queda reservada de 10:00 a 10:45", async () => {
  const resultado = await reservar("10:00");
  const esperada = {
    profesionalId: clinica.maria.id,
    servicioId: clinica.fisioterapia.id,
    pacienteId: clinica.paciente.id,
    inicio: a("10:00"),
    fin: a("10:45"),
    estado: "reservada",
  };
  expect(resultado).toEqual({ ok: true, cita: { id: expect.any(String), ...esperada } });

  const filas = await bd()`
    SELECT clinica_id, inicio, fin, estado FROM cita WHERE clinica_id = ${clinica.id}`;
  expect([...filas]).toEqual([
    { clinica_id: clinica.id, inicio: a("10:00"), fin: a("10:45"), estado: "reservada" },
  ]);
});

test("[H1-E2] [RN1] a las 10:30 María ya está ocupada", async () => {
  await reservar("10:00");
  expect(await reservar("10:30")).toEqual(OCUPADA);
  expect(await contarCitas()).toBe(1);
});

test("[H1-E3] [RN1] se puede empezar justo cuando acaba la anterior, y acabar cuando empieza", async () => {
  await reservar("10:00");
  expect(await reservar("10:45")).toMatchObject({ ok: true });
  expect(await reservar("09:15")).toMatchObject({ ok: true });
});

test("[H1-E4] [RN1] Jorge puede atender mientras María está ocupada", async () => {
  await reservar("10:00");
  expect(await reservar("10:00", { profesionalId: clinica.jorge.id })).toMatchObject({ ok: true });
});

test("[RN1] un mismo paciente puede tener dos citas a la vez con profesionales distintos", async () => {
  await reservar("10:00");
  const conLucia = { profesionalId: clinica.lucia.id, servicioId: clinica.nutricion.id };
  expect(await reservar("10:00", conLucia)).toMatchObject({
    ok: true,
    cita: { pacienteId: clinica.paciente.id },
  });
});

test("[H1-E5] [RN1] de dos reservas a la vez que se pisan, solo una queda registrada", async () => {
  const resultados = await Promise.all([reservar("10:00"), reservar("10:15")]);
  expect(resultados.filter((r) => r.ok)).toHaveLength(1);
  expect(resultados.filter((r) => !r.ok)).toEqual([OCUPADA]);
  expect(await contarCitas()).toBe(1);
});

test("[H1-E6] [RN2] a las 12:00 no se puede reservar para las 11:30 de hoy", async () => {
  expect(await reservar("11:30", { fecha: HOY })).toMatchObject({
    ok: false,
    motivo: "hora_pasada",
    mensaje: "Esa hora ya ha pasado. Elige otra.",
  });
  expect(await reservar("12:00", { fecha: HOY })).toMatchObject({ ok: true });
});

test("[RN2] la hora se comprueba al obtener el turno, no al pedirlo", async () => {
  let ahora = instanteEnMadrid(HOY, "12:14");
  const { contexto, maria, fisioterapia, paciente } = clinica;
  let pedida: ReturnType<typeof crearCita> | undefined;
  await bd().begin(async (tx) => {
    await tx`SELECT id FROM profesional WHERE id = ${maria.id} FOR NO KEY UPDATE`;
    pedida = crearCita(
      { ...contexto, reloj: () => ahora },
      {
        profesionalId: maria.id,
        servicioId: fisioterapia.id,
        pacienteId: paciente.id,
        fecha: HOY,
        hora: "12:15",
      },
    );
    await tx`SELECT pg_sleep(0.2)`;
    ahora = instanteEnMadrid(HOY, "12:16");
  });
  expect(await pedida).toMatchObject({ ok: false, motivo: "hora_pasada" });
});

test("[H1-E7] [RN7] a las 19:30 terminaría fuera de horario y a las 19:15 no", async () => {
  expect(await reservar("19:30")).toEqual({
    ok: false,
    motivo: "fuera_de_horario",
    mensaje: "La cita debe empezar y terminar entre las 9:00 y las 20:00.",
  });
  expect(await reservar("19:15")).toMatchObject({ ok: true, cita: { fin: a("20:00") } });
});

test("[RN7] no se reserva en fin de semana", async () => {
  expect(await reservar("10:00", { fecha: "2027-01-16" })).toMatchObject({
    ok: false,
    motivo: "clinica_cerrada",
    mensaje: "La clínica cierra los sábados y domingos.",
  });
});

test("[H1-E9] [RN6] [FR-007] María solo ofrece servicios de fisioterapia", async () => {
  const catalogo = await obtenerCatalogo(clinica.contexto);
  if (!catalogo.ok) throw new Error(catalogo.mensaje);
  expect(catalogo.profesionales).toEqual([clinica.jorge, clinica.lucia, clinica.maria]);
  expect(catalogo.servicios).toEqual([clinica.nutricion, clinica.fisioterapia]);
  expect(catalogo.servicios.filter((s) => ofrece(clinica.maria, s))).toEqual([
    clinica.fisioterapia,
  ]);

  expect(await reservar("10:00", { servicioId: clinica.nutricion.id })).toMatchObject({
    ok: false,
    motivo: "servicio_no_corresponde",
  });
});

test("[H1-E10] [RN8] no se puede empezar a las 10:07", async () => {
  expect(await reservar("10:07")).toEqual({
    ok: false,
    motivo: "inicio_no_permitido",
    mensaje: "Las citas empiezan cada 15 minutos: en punto, y cuarto, y media o menos cuarto.",
  });
  expect(await contarCitas()).toBe(0);
});

describe("[RN1] solape por cada lado", () => {
  beforeEach(async () => {
    await insertarCita(clinica, a("12:00"), a("12:45"));
  });

  test.each([
    ["coincide exactamente", "12:00", 45],
    ["empieza dentro", "12:30", 45],
    ["termina dentro", "11:30", 45],
    ["la contiene", "11:45", 90],
    ["está contenida", "12:15", 15],
  ])("[RN1] rechaza una cita que %s", async (_caso, hora, duracion) => {
    await bd()`
      UPDATE servicio SET duracion_min = ${duracion} WHERE id = ${clinica.fisioterapia.id}`;
    expect(await reservar(hora)).toEqual(OCUPADA);
    expect(await contarCitas()).toBe(1);
  });
});

test("[RN1] las citas completadas ocupan tiempo; las canceladas y no asistidas, no", async () => {
  await insertarCita(clinica, a("10:00"), a("10:45"), { estado: "completada" });
  await insertarCita(clinica, a("12:00"), a("12:45"), { estado: "cancelada" });
  await insertarCita(clinica, a("13:00"), a("13:45"), { estado: "no_asistida" });
  expect(await reservar("10:00")).toEqual(OCUPADA);
  expect(await reservar("12:00")).toMatchObject({ ok: true });
  expect(await reservar("13:00")).toMatchObject({ ok: true });
});

test("[FR-019] los datos de otra clínica se tratan como inexistentes", async () => {
  const otra = await crearClinica(clinica.contexto.reloj);
  for (const ajeno of [
    { profesionalId: otra.maria.id },
    { servicioId: otra.fisioterapia.id },
    { pacienteId: otra.paciente.id },
    { profesionalId: randomUUID() },
    { pacienteId: "no-es-un-identificador" },
  ]) {
    expect(await reservar("10:00", ajeno)).toMatchObject({ ok: false, motivo: "no_encontrado" });
  }
  expect(await contarCitas()).toBe(0);
});

test.each([
  ["profesional", { profesionalId: "" }, "Elige un profesional."],
  ["servicio", { servicioId: "" }, "Elige un servicio."],
  ["paciente", { pacienteId: "" }, "Elige un paciente."],
  ["fecha", { fecha: "" }, "Elige el día de la cita."],
  ["fecha", { fecha: "2027-02-30" }, "Elige el día de la cita."],
  ["hora", { hora: "" }, "Elige la hora de la cita."],
  ["hora", { hora: "25:00" }, "Elige la hora de la cita."],
])("[FR-001] todos los datos son obligatorios y válidos: %s", async (campo, cambios, mensaje) => {
  expect(await reservar("10:00", cambios)).toEqual({
    ok: false,
    motivo: "datos_no_validos",
    mensaje,
    campo,
  });
});

test("[FR-003] los datos van antes que la existencia, y esta antes que las reglas", async () => {
  expect(await reservar("", { pacienteId: randomUUID() })).toMatchObject({
    motivo: "datos_no_validos",
  });
  expect(await reservar("10:07", { pacienteId: randomUUID() })).toMatchObject({
    motivo: "no_encontrado",
  });
  // RN2 va antes que RN1: la hora está ocupada y además ha pasado.
  expect(await reservar("14:00", { fecha: HOY })).toMatchObject({ ok: true });
  clinica.contexto.reloj = () => instanteEnMadrid(HOY, "15:00");
  expect(await reservar("14:00", { fecha: HOY })).toMatchObject({ motivo: "hora_pasada" });
});

test("[FR-018] sin acceso vigente no se reserva ni se ve el catálogo", async () => {
  // El acceso se creó a las 12:00: a medianoche se cumplen las 12 horas.
  clinica.contexto.reloj = () => instanteEnMadrid(MANANA, "00:00");
  expect(await reservar("10:00")).toMatchObject({ ok: false, motivo: "acceso_caducado" });
  expect(await obtenerCatalogo(clinica.contexto)).toMatchObject({
    ok: false,
    motivo: "acceso_caducado",
  });
  expect(await contarCitas()).toBe(0);
});
