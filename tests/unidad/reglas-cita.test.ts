import { describe, expect, test } from "vitest";
import { horasDeInicio, ofrece, revisarCita } from "../../src/dominio/reglas-cita.ts";
import { instanteEnMadrid } from "../../src/dominio/tiempo.ts";

const maria = { id: "maria", nombre: "María", especialidad: "Fisioterapia" };
const servicio = (especialidad: string, duracionMin: number) => ({
  id: especialidad,
  nombre: especialidad,
  especialidad,
  duracionMin,
  precioCentimos: 4000,
});
const fisioterapia = servicio("Fisioterapia", 45);
const nutricion = servicio("Nutrición", 30);

const MARTES = "2027-01-12";
const SABADO = "2027-01-16";
const DOMINGO = "2027-01-17";

const revisar = (cambios: Partial<Parameters<typeof revisarCita>[0]> = {}) =>
  revisarCita({
    profesional: maria,
    servicio: fisioterapia,
    fecha: MARTES,
    hora: "10:00",
    ahora: instanteEnMadrid("2027-01-11", "12:00"),
    ...cambios,
  });

describe("[RN3] fin calculado", () => {
  test("[RN3] el fin es el inicio más la duración del servicio", () => {
    expect(revisar()).toEqual({
      ok: true,
      inicio: instanteEnMadrid(MARTES, "10:00"),
      fin: instanteEnMadrid(MARTES, "10:45"),
    });
    expect(revisar({ servicio: servicio("Fisioterapia", 60) })).toMatchObject({
      fin: instanteEnMadrid(MARTES, "11:00"),
    });
  });

  test.each(["2026-03-30", "2026-10-26"])(
    "[RN3] la duración real se mantiene tras el cambio de hora, el %s",
    (fecha) => {
      const revision = revisar({ fecha, ahora: instanteEnMadrid(fecha, "08:00") });
      if (!revision.ok) throw new Error(revision.mensaje);
      expect(revision.fin.getTime() - revision.inicio.getTime()).toBe(45 * 60_000);
      expect(revision.inicio).toEqual(instanteEnMadrid(fecha, "10:00"));
    },
  );
});

describe("[RN6] especialidad", () => {
  test("[RN6] un profesional solo ofrece los servicios de su especialidad", () => {
    expect(ofrece(maria, fisioterapia)).toBe(true);
    expect(ofrece(maria, nutricion)).toBe(false);
    expect(revisar({ servicio: nutricion })).toEqual({
      ok: false,
      motivo: "servicio_no_corresponde",
      mensaje: "María no ofrece ese servicio. Elige otro.",
    });
  });
});

describe("[RN8] cuartos de hora", () => {
  test.each(["10:00", "10:15", "10:30", "10:45"])("[RN8] acepta las %s", (hora) => {
    expect(revisar({ hora })).toMatchObject({ ok: true });
  });

  test.each(["10:07", "10:01", "10:14", "10:59"])("[RN8] rechaza las %s", (hora) => {
    expect(revisar({ hora })).toMatchObject({ ok: false, motivo: "inicio_no_permitido" });
  });

  test("[RN8] [FR-001] solo se ofrecen cuartos de hora dentro del horario", () => {
    const horas = horasDeInicio();
    expect(horas).toHaveLength(44);
    expect(horas.slice(0, 5)).toEqual(["09:00", "09:15", "09:30", "09:45", "10:00"]);
    expect(horas.at(-1)).toBe("19:45");
  });
});

describe("[RN7] horario de atención", () => {
  test.each([
    ["09:00", 45],
    ["19:15", 45],
    ["19:00", 60],
    ["09:00", 660],
  ])("[RN7] acepta empezar a las %s con %i minutos", (hora, duracion) => {
    expect(revisar({ hora, servicio: servicio("Fisioterapia", duracion) })).toMatchObject({
      ok: true,
    });
  });

  test.each([
    ["08:45", 45],
    ["19:30", 45],
    ["20:00", 45],
    ["00:00", 45],
    ["23:45", 45],
    ["09:15", 660],
  ])("[RN7] rechaza empezar a las %s con %i minutos", (hora, duracion) => {
    expect(revisar({ hora, servicio: servicio("Fisioterapia", duracion) })).toMatchObject({
      ok: false,
      motivo: "fuera_de_horario",
    });
  });

  test.each([SABADO, DOMINGO])("[RN7] rechaza el %s porque la clínica cierra", (fecha) => {
    expect(revisar({ fecha })).toMatchObject({ ok: false, motivo: "clinica_cerrada" });
  });

  test("[RN7] abre de lunes a viernes", () => {
    for (const fecha of ["2027-01-18", "2027-01-19", "2027-01-20", "2027-01-21", "2027-01-22"]) {
      expect(revisar({ fecha }), fecha).toMatchObject({ ok: true });
    }
  });
});

describe("[RN2] hora pasada", () => {
  const inicio = instanteEnMadrid(MARTES, "10:00");

  test("[RN2] acepta el mismo instante y rechaza en cuanto ha pasado", () => {
    expect(revisar({ ahora: inicio })).toMatchObject({ ok: true });
    expect(revisar({ ahora: new Date(inicio.getTime() + 1) })).toMatchObject({
      ok: false,
      motivo: "hora_pasada",
    });
  });
});

test("[FR-003] si se incumplen varias reglas, comunica la primera: RN6, RN8, RN7 y RN2", () => {
  const ahora = instanteEnMadrid("2027-02-01", "12:00");
  const todo = { servicio: nutricion, fecha: SABADO, hora: "20:07", ahora };
  expect(revisar(todo)).toMatchObject({ motivo: "servicio_no_corresponde" });
  expect(revisar({ ...todo, servicio: fisioterapia })).toMatchObject({
    motivo: "inicio_no_permitido",
  });
  expect(revisar({ fecha: SABADO, hora: "20:00", ahora })).toMatchObject({
    motivo: "clinica_cerrada",
  });
  expect(revisar({ hora: "20:00", ahora })).toMatchObject({ motivo: "fuera_de_horario" });
  expect(revisar({ ahora })).toMatchObject({ motivo: "hora_pasada" });
});
