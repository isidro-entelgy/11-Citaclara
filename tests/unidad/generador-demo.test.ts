import { createHash } from "node:crypto";
import { describe, expect, test } from "vitest";
import { type Demo, generarDemo } from "../../src/demo/generador.ts";
import { calcularHuecos, ocupaTiempo } from "../../src/dominio/huecos.ts";
import { estaCerrada, revisarCita } from "../../src/dominio/reglas-cita.ts";
import { enMadrid, sumarDias } from "../../src/dominio/tiempo.ts";
import type { Cita, EstadoCita } from "../../src/dominio/tipos.ts";

const HORA_MS = 60 * 60_000;

const laborables = (desde: string, dias: number) =>
  Array.from({ length: dias }, (_, i) => sumarDias(desde, i)).filter((dia) => !estaCerrada(dia));

const fechaDe = (cita: Cita) => enMadrid(cita.inicio).fecha;

function citasDe(demo: Demo, profesionalId: string, dia: string): Cita[] {
  return demo.citas.filter((c) => c.profesionalId === profesionalId && fechaDe(c) === dia);
}

test("[FR-022] el catálogo es exactamente el de Clínica Eleva", () => {
  const { clinica, profesionales, servicios } = generarDemo("eleva", "2026-12-22");
  expect(clinica.nombre).toBe("Clínica Eleva");
  expect(profesionales.map((p) => [p.nombre, p.especialidad])).toEqual([
    ["María", "Fisioterapia"],
    ["Jorge", "Fisioterapia"],
    ["Lucía", "Nutrición"],
  ]);
  expect(servicios.map((s) => [s.nombre, s.especialidad, s.duracionMin, s.precioCentimos])).toEqual(
    [
      ["Sesión de fisioterapia", "Fisioterapia", 45, 4000],
      ["Primera visita de fisioterapia", "Fisioterapia", 60, 5000],
      ["Consulta de nutrición", "Nutrición", 30, 3500],
      ["Primera visita de nutrición", "Nutrición", 45, 4500],
    ],
  );
});

test("[FR-022] hay 40 pacientes distintos con nombre, teléfono y email ficticios", () => {
  const { pacientes } = generarDemo("eleva", "2026-12-22");
  expect(pacientes).toHaveLength(40);
  for (const campo of ["id", "nombre", "telefono", "email"] as const) {
    expect(new Set(pacientes.map((p) => p[campo])).size).toBe(40);
  }
  for (const { nombre, telefono, email } of pacientes) {
    expect(nombre).toMatch(/^\p{Lu}\p{L}+ \p{Lu}\p{L}+ \p{Lu}\p{L}+$/u);
    expect(telefono).toMatch(/^600 000 \d{3}$/);
    // example.com está reservado: ningún correo puede llegar a una persona real.
    expect(email).toMatch(/^[a-z]+\.[a-z]+@example\.com$/);
  }
});

describe("[FR-025] determinismo", () => {
  test("[FR-025] la misma semilla y fecha dan los mismos datos", () => {
    expect(generarDemo("eleva", "2026-12-22")).toEqual(generarDemo("eleva", "2026-12-22"));
  });

  test("[FR-025] la historia que citan las demás specs no ha cambiado", () => {
    // Huella anterior a RN9. Si cambia, dejan de valer las cifras que citan la 002 y la 004.
    const demo = JSON.stringify(generarDemo("eleva", "2026-12-22"));
    expect(createHash("sha256").update(demo).digest("hex")).toBe(
      "722e51cdcbe2120b5700747bcee4c243c3783485f43e026c3ec61588c5676a38",
    );
  });

  test("[FR-025] otra semilla u otra fecha dan otra historia", () => {
    const { citas } = generarDemo("eleva", "2026-12-22");
    expect(generarDemo("otra", "2026-12-22").citas).not.toEqual(citas);
    expect(generarDemo("eleva", "2026-12-23").citas).not.toEqual(citas);
  });

  test("[FR-025] ningún identificador se repite", () => {
    const { clinica, profesionales, servicios, pacientes, citas } = generarDemo(
      "eleva",
      "2026-12-22",
    );
    const ids = [clinica, ...profesionales, ...servicios, ...pacientes, ...citas].map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe.each([
  ["un martes", "eleva", "2026-12-22"],
  ["otra semilla", "otra", "2026-12-22"],
  ["un lunes", "eleva", "2027-01-11"],
  ["un sábado", "eleva", "2026-12-26"],
  ["un domingo", "eleva", "2026-12-27"],
  ["con el cambio de marzo en el pasado", "eleva", "2027-04-07"],
  ["con el cambio de marzo por delante", "eleva", "2027-03-24"],
  ["con el cambio de octubre por delante", "eleva", "2026-10-21"],
  ["el domingo del cambio de octubre", "eleva", "2026-10-25"],
  ["un 29 de febrero", "eleva", "2028-02-29"],
])("fecha de referencia: %s (semilla %s, %s)", (_caso, semilla, fecha) => {
  const demo = generarDemo(semilla, fecha);
  const pasado = demo.citas.filter((c) => fechaDe(c) < fecha);
  const futuro = demo.citas.filter((c) => fechaDe(c) >= fecha);

  test("[FR-023] entre 4 y 8 citas por profesional y día laborable de las 8 semanas previas", () => {
    const dias = laborables(sumarDias(fecha, -56), 56);
    expect(dias).toHaveLength(40);
    for (const { id } of demo.profesionales) {
      for (const dia of dias) {
        const cuantas = citasDe(demo, id, dia).length;
        expect(cuantas).toBeGreaterThanOrEqual(4);
        expect(cuantas).toBeLessThanOrEqual(8);
      }
    }
    expect(new Set(pasado.map(fechaDe))).toEqual(new Set(dias));
  });

  test("[FR-023] el pasado está cerrado, con un 9-11 % no asistidas y un 7-9 % canceladas", () => {
    const parte = (estado: EstadoCita) =>
      pasado.filter((c) => c.estado === estado).length / pasado.length;
    expect(parte("reservada")).toBe(0);
    expect(parte("no_asistida")).toBeGreaterThanOrEqual(0.09);
    expect(parte("no_asistida")).toBeLessThanOrEqual(0.11);
    expect(parte("cancelada")).toBeGreaterThanOrEqual(0.07);
    expect(parte("cancelada")).toBeLessThanOrEqual(0.09);
  });

  test("[FR-024] entre 3 y 6 reservadas al día en 2 semanas, con un hueco de 60 minutos", () => {
    const dias = laborables(fecha, 14);
    expect(dias).toHaveLength(10);
    for (const { id } of demo.profesionales) {
      for (const dia of dias) {
        const citas = citasDe(demo, id, dia);
        expect(citas.length).toBeGreaterThanOrEqual(3);
        expect(citas.length).toBeLessThanOrEqual(6);
        const huecos = calcularHuecos(dia, citas).map((h) => h.fin.getTime() - h.inicio.getTime());
        expect(Math.max(...huecos)).toBeGreaterThanOrEqual(HORA_MS);
      }
    }
    expect(futuro.every((c) => c.estado === "reservada")).toBe(true);
    expect(new Set(futuro.map(fechaDe))).toEqual(new Set(dias));
  });

  test("[FR-025] [RN3] [RN6] [RN7] [RN8] cada cita cumple las reglas, salvo RN2", () => {
    const porId = <T extends { id: string }>(filas: T[]) => new Map(filas.map((f) => [f.id, f]));
    const profesionales = porId(demo.profesionales);
    const servicios = porId(demo.servicios);
    const pacientes = porId(demo.pacientes);
    for (const cita of demo.citas) {
      const profesional = profesionales.get(cita.profesionalId);
      const servicio = servicios.get(cita.servicioId);
      if (!profesional || !servicio) throw new Error("La cita no usa el catálogo.");
      expect(pacientes.has(cita.pacienteId)).toBe(true);
      const { fecha: dia, hora } = enMadrid(cita.inicio);
      const ahora = cita.inicio;
      expect(revisarCita({ profesional, servicio, fecha: dia, hora, ahora })).toEqual({
        ok: true,
        inicio: cita.inicio,
        fin: cita.fin,
      });
    }
  });

  test("[RN1] [SC-002] [H5-E3] ningún profesional tiene dos citas a la vez", () => {
    for (const { id } of demo.profesionales) {
      const ocupadas = demo.citas
        .filter((c) => c.profesionalId === id && ocupaTiempo(c))
        .sort((x, y) => x.inicio.getTime() - y.inicio.getTime());
      ocupadas.slice(1).forEach((cita, i) => {
        expect(cita.inicio.getTime()).toBeGreaterThanOrEqual(ocupadas[i]?.fin.getTime() ?? 0);
      });
    }
  });
});
