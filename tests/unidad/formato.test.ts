import { describe, expect, test } from "vitest";
import {
  formatearFecha,
  formatearFechaYHora,
  formatearHora,
  formatearPrecio,
} from "../../src/dominio/formato.ts";
import {
  enMadrid,
  esFechaValida,
  instanteEnMadrid,
  limitesDelDia,
  sumarDias,
} from "../../src/dominio/tiempo.ts";

const MINUTO = 60_000;
const HORA = 60 * MINUTO;

describe("[FR-020] formatos", () => {
  test("[FR-020] la fecha lleva día de la semana, día, mes en letra y año", () => {
    expect(formatearFecha("2026-12-22")).toBe("martes, 22 de diciembre de 2026");
    expect(formatearFecha("2027-01-01")).toBe("viernes, 1 de enero de 2027");
  });

  test("[FR-020] la hora usa el formato de 24 horas y la zona de Madrid", () => {
    expect(formatearHora(new Date("2026-12-22T15:30:00Z"))).toBe("16:30");
    expect(formatearHora(new Date("2026-12-22T08:00:00Z"))).toBe("9:00");
    expect(formatearHora(new Date("2026-12-21T23:05:00Z"))).toBe("0:05");
  });

  test("[FR-020] fecha y hora juntas", () => {
    expect(formatearFechaYHora(new Date("2026-12-22T15:30:00Z"))).toBe(
      "martes, 22 de diciembre de 2026, 16:30",
    );
    // En Madrid ya es el día siguiente.
    expect(formatearFechaYHora(new Date("2026-12-22T23:30:00Z"))).toBe(
      "miércoles, 23 de diciembre de 2026, 0:30",
    );
  });

  test("[FR-020] los precios van en euros con dos decimales", () => {
    // Intl separa la cifra del símbolo con un espacio que no permite partir la línea.
    expect(formatearPrecio(4000)).toBe("40,00\u00a0€");
    expect(formatearPrecio(3505)).toBe("35,05\u00a0€");
    expect(formatearPrecio(0)).toBe("0,00\u00a0€");
    expect(formatearPrecio(1234567)).toBe("12.345,67\u00a0€");
  });
});

describe("[FR-020] hora de Madrid", () => {
  test("[FR-020] convierte en ambos sentidos", () => {
    const instante = instanteEnMadrid("2026-12-22", "16:30");
    expect(instante.toISOString()).toBe("2026-12-22T15:30:00.000Z");
    expect(enMadrid(instante)).toEqual({ fecha: "2026-12-22", hora: "16:30" });
  });

  test("[FR-020] las 9:00 siguen siendo las 9:00 tras el cambio de marzo", () => {
    expect(instanteEnMadrid("2026-03-27", "09:00").toISOString()).toBe("2026-03-27T08:00:00.000Z");
    expect(instanteEnMadrid("2026-03-30", "09:00").toISOString()).toBe("2026-03-30T07:00:00.000Z");
    expect(formatearHora(new Date("2026-03-30T07:00:00Z"))).toBe("9:00");
  });

  test("[FR-020] las 9:00 siguen siendo las 9:00 tras el cambio de octubre", () => {
    expect(instanteEnMadrid("2026-10-23", "09:00").toISOString()).toBe("2026-10-23T07:00:00.000Z");
    expect(instanteEnMadrid("2026-10-26", "09:00").toISOString()).toBe("2026-10-26T08:00:00.000Z");
    expect(formatearHora(new Date("2026-10-26T08:00:00Z"))).toBe("9:00");
  });

  test.each([
    ["2026-03-29", 23],
    ["2026-10-25", 25],
    ["2026-12-22", 24],
  ])("[FR-020] el día %s dura %i horas", (fecha, horas) => {
    const { desde, hasta } = limitesDelDia(fecha);
    expect(enMadrid(desde)).toEqual({ fecha, hora: "00:00" });
    expect(enMadrid(new Date(hasta.getTime() - MINUTO))).toEqual({ fecha, hora: "23:59" });
    expect((hasta.getTime() - desde.getTime()) / HORA).toBe(horas);
  });

  test("[FR-008] distingue las fechas reales de las que no existen", () => {
    expect(esFechaValida("2028-02-29")).toBe(true);
    for (const texto of ["2026-02-29", "2026-13-01", "22-12-2026", "2026-12-22T10:00", "", "hoy"]) {
      expect(esFechaValida(texto), texto).toBe(false);
    }
    // Lo que contiene un campo de fecha mientras se escribe el año.
    for (const texto of ["0002-12-22", "0020-12-22", "0202-12-22"]) {
      expect(esFechaValida(texto), texto).toBe(false);
    }
  });

  test("[FR-008] pasa al día anterior y al siguiente, también al cambiar de mes o de hora", () => {
    expect(sumarDias("2026-12-31", 1)).toBe("2027-01-01");
    expect(sumarDias("2028-03-01", -1)).toBe("2028-02-29");
    expect(sumarDias("2026-03-29", 1)).toBe("2026-03-30");
    expect(sumarDias("2026-10-25", 1)).toBe("2026-10-26");
  });
});
