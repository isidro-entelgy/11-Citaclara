import { ZONA } from "./tiempo.ts";

// Una fecha sin hora no tiene zona: se interpreta y se escribe en UTC para que no cambie de día.
const FECHA = new Intl.DateTimeFormat("es-ES", { dateStyle: "full", timeZone: "UTC" });
const FECHA_MADRID = new Intl.DateTimeFormat("es-ES", { dateStyle: "full", timeZone: ZONA });
const HORA = new Intl.DateTimeFormat("es-ES", {
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: ZONA,
});
const PRECIO = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

/** «martes, 22 de diciembre de 2026», a partir de AAAA-MM-DD. */
export function formatearFecha(fecha: string): string {
  return FECHA.format(new Date(`${fecha}T00:00:00Z`));
}

/** «16:30», en hora de Madrid. */
export function formatearHora(instante: Date): string {
  return HORA.format(instante);
}

/** «martes, 22 de diciembre de 2026, 16:30», en hora de Madrid. */
export function formatearFechaYHora(instante: Date): string {
  return `${FECHA_MADRID.format(instante)}, ${HORA.format(instante)}`;
}

/** «40,00 €», a partir de céntimos enteros. */
export function formatearPrecio(centimos: number): string {
  return PRECIO.format(centimos / 100);
}
