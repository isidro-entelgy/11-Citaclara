import { describe, expect, test } from "vitest";
import {
  calcularHuecos,
  horaPropuesta,
  proponerHoras,
  siguienteHueco,
} from "../../src/dominio/huecos.ts";
import { instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import type { EstadoCita } from "../../src/dominio/tipos.ts";

const MARTES = "2027-01-12";
const a = (hora: string, fecha = MARTES) => instanteEnMadrid(fecha, hora);
const tramo = (inicio: string, fin: string) => ({ inicio: a(inicio), fin: a(fin) });
const cita = (inicio: string, fin: string, estado: EstadoCita = "reservada") => ({
  ...tramo(inicio, fin),
  estado,
});

describe("[FR-011] huecos libres", () => {
  test("[H2-E1] [FR-010] entre dos citas queda libre de 10:30 a 11:00", () => {
    expect(calcularHuecos(MARTES, [cita("10:00", "10:30"), cita("11:00", "11:45")])).toEqual([
      tramo("09:00", "10:00"),
      tramo("10:30", "11:00"),
      tramo("11:45", "20:00"),
    ]);
  });

  test("[H2-E2] un día laborable sin citas está libre de 9:00 a 20:00", () => {
    expect(calcularHuecos(MARTES, [])).toEqual([tramo("09:00", "20:00")]);
  });

  test("[FR-011] no hay huecos entre citas contiguas ni en los extremos ocupados", () => {
    const citas = [cita("09:00", "10:00"), cita("10:00", "11:00"), cita("19:15", "20:00")];
    expect(calcularHuecos(MARTES, citas)).toEqual([tramo("11:00", "19:15")]);
    expect(calcularHuecos(MARTES, [cita("09:00", "20:00")])).toEqual([]);
  });

  test("[FR-011] no depende del orden de las citas", () => {
    const citas = [cita("11:00", "11:45"), cita("10:00", "10:30")];
    expect(calcularHuecos(MARTES, citas)).toEqual(calcularHuecos(MARTES, citas.toReversed()));
  });

  test("[H2-E5] [FR-012] las canceladas y no asistidas no ocupan; las completadas, sí", () => {
    const citas = [
      cita("10:00", "11:00", "cancelada"),
      cita("12:00", "13:00", "no_asistida"),
      cita("14:00", "15:00", "completada"),
    ];
    expect(calcularHuecos(MARTES, citas)).toEqual([
      tramo("09:00", "14:00"),
      tramo("15:00", "20:00"),
    ]);
  });

  test.each(["2027-01-16", "2027-01-17"])("[H2-E6] el %s no hay huecos", (fecha) => {
    expect(calcularHuecos(fecha, [])).toEqual([]);
  });

  test.each(["2026-03-30", "2026-10-26"])(
    "[FR-011] tras el cambio de hora, el %s se abre a las 9:00 de Madrid",
    (fecha) => {
      expect(calcularHuecos(fecha, [])).toEqual([
        { inicio: a("09:00", fecha), fin: a("20:00", fecha) },
      ]);
    },
  );
});

describe("[FR-013] hora propuesta", () => {
  const hueco = tramo("11:00", "13:00");

  test("[H2-E4] a las 12:07, en un hueco que empezó a las 11:00, propone las 12:15", () => {
    expect(horaPropuesta(hueco, a("12:07"))).toEqual(a("12:15"));
  });

  test("[H2-E4] si el hueco no ha empezado, propone su inicio", () => {
    expect(horaPropuesta(hueco, a("08:00"))).toEqual(a("11:00"));
    expect(horaPropuesta(hueco, a("10:59"))).toEqual(a("11:00"));
  });

  test("[RN2] [RN8] un cuarto de hora vale hasta su instante exacto", () => {
    expect(horaPropuesta(hueco, a("12:15"))).toEqual(a("12:15"));
    expect(horaPropuesta(hueco, new Date(a("12:15").getTime() + 1))).toEqual(a("12:30"));
  });

  test("[RN8] si el hueco empieza entre dos cuartos, propone el siguiente", () => {
    expect(horaPropuesta(tramo("11:20", "13:00"), a("08:00"))).toEqual(a("11:30"));
    expect(horaPropuesta(tramo("11:20", "11:30"), a("08:00"))).toBeNull();
  });

  test("[FR-013] no propone nada si ya no queda un cuarto de hora dentro del hueco", () => {
    expect(horaPropuesta(hueco, a("12:45"))).toEqual(a("12:45"));
    expect(horaPropuesta(hueco, a("12:46"))).toBeNull();
    expect(horaPropuesta(hueco, a("13:00"))).toBeNull();
    expect(horaPropuesta(hueco, a("18:00"))).toBeNull();
  });
});

test("[SC-004] el siguiente hueco es el primero que todavía se puede reservar", () => {
  const huecos = [tramo("09:00", "10:00"), tramo("11:00", "12:00"), tramo("13:00", "20:00")];
  const siguiente = (hora: string) => siguienteHueco(proponerHoras(huecos, a(hora)));
  expect(siguiente("08:00")).toEqual({ ...huecos[0], propuesta: a("09:00") });
  expect(siguiente("09:50")).toEqual({ ...huecos[1], propuesta: a("11:00") });
  expect(siguiente("13:10")).toEqual({ ...huecos[2], propuesta: a("13:15") });
  expect(siguiente("20:00")).toBeUndefined();
  expect(siguienteHueco([])).toBeUndefined();
});
