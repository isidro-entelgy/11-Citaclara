import { Temporal } from "temporal-polyfill";

/** Hora oficial de todas las clínicas. */
export const ZONA = "Europe/Madrid";

/** `fecha` es AAAA-MM-DD y `hora` es HH:MM, ambas en hora de Madrid. */
export function instanteEnMadrid(fecha: string, hora: string): Date {
  const local = Temporal.PlainDateTime.from(`${fecha}T${hora}`);
  return new Date(local.toZonedDateTime(ZONA).epochMilliseconds);
}

export function enMadrid(instante: Date): { fecha: string; hora: string } {
  const local = Temporal.Instant.fromEpochMilliseconds(instante.getTime()).toZonedDateTimeISO(ZONA);
  return {
    fecha: local.toPlainDate().toString(),
    hora: local.toPlainTime().toString({ smallestUnit: "minute" }),
  };
}

export function sumarDias(fecha: string, dias: number): string {
  return Temporal.PlainDate.from(fecha).add({ days: dias }).toString();
}

/** Primer instante del día y primero del siguiente: el intervalo excluye `hasta`. */
export function limitesDelDia(fecha: string): { desde: Date; hasta: Date } {
  const dia = Temporal.PlainDate.from(fecha);
  const comienzo = (d: Temporal.PlainDate) => new Date(d.toZonedDateTime(ZONA).epochMilliseconds);
  return { desde: comienzo(dia), hasta: comienzo(dia.add({ days: 1 })) };
}

/**
 * Una fecha real entre los años 1000 y 2999. Al escribir «2027» en un campo de fecha, el navegador
 * pasa por los años 2, 20 y 202: no deben tomarse por fechas elegidas.
 */
export function esFechaValida(texto: string): boolean {
  if (!/^[12]\d{3}-\d{2}-\d{2}$/.test(texto)) return false;
  try {
    Temporal.PlainDate.from(texto);
    return true;
  } catch {
    return false;
  }
}

export function esHoraValida(texto: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(texto);
}
