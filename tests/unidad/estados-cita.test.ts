import { describe, expect, test } from "vitest";
import {
  accionesPermitidas,
  type EstadoFinal,
  esEstadoFinal,
  revisarCambio,
} from "../../src/dominio/estados-cita.ts";
import { instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import type { EstadoCita } from "../../src/dominio/tipos.ts";

const inicio = instanteEnMadrid("2027-01-12", "10:00");
const antes = new Date(inicio.getTime() - 1);
const despues = new Date(inicio.getTime() + 1);
const reservada = { estado: "reservada" as EstadoCita, inicio };
const FINALES: EstadoFinal[] = ["completada", "no_asistida", "cancelada"];

describe("[RN4] desde reservada", () => {
  test("[H3-E4] [FR-016] antes de la hora de inicio solo se puede cancelar", () => {
    expect(accionesPermitidas(reservada, antes)).toEqual(["cancelada"]);
    expect(revisarCambio(reservada, "cancelada", antes)).toEqual({ ok: true });
    for (const estado of ["completada", "no_asistida"] as const) {
      expect(revisarCambio(reservada, estado, antes)).toEqual({
        ok: false,
        motivo: "aun_no_empezada",
        mensaje: "Podrás marcarla cuando llegue su hora de inicio.",
      });
    }
  });

  test.each([
    ["justo en", inicio],
    ["después de", despues],
  ])("[FR-015] [FR-016] %s la hora de inicio se permiten las tres acciones", (_caso, ahora) => {
    expect(accionesPermitidas(reservada, ahora)).toEqual(FINALES);
    for (const estado of FINALES) {
      expect(revisarCambio(reservada, estado, ahora)).toEqual({ ok: true });
    }
  });
});

test.each(FINALES)("[RN4] [H3-E5] desde %s no se permite ningún cambio", (estado) => {
  for (const ahora of [antes, despues]) {
    expect(accionesPermitidas({ estado, inicio }, ahora)).toEqual([]);
    for (const nuevo of FINALES) {
      // Aunque la cita no haya empezado, el motivo es que ya está cerrada.
      expect(revisarCambio({ estado, inicio }, nuevo, ahora)).toEqual({
        ok: false,
        motivo: "ya_no_reservada",
        mensaje: "Esta cita ya no está reservada y no se puede cambiar.",
      });
    }
  }
});

test("[RN4] solo hay tres estados finales", () => {
  for (const estado of FINALES) expect(esEstadoFinal(estado)).toBe(true);
  for (const texto of ["reservada", "pendiente", "", "toString"]) {
    expect(esEstadoFinal(texto), texto).toBe(false);
  }
});
