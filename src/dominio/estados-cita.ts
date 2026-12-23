import { rechazar } from "./mensajes.ts";
import type { EstadoCita, Rechazo } from "./tipos.ts";

/** RN4: de reservada se pasa a uno de estos tres, y son definitivos. */
export type EstadoFinal = Exclude<EstadoCita, "reservada">;

const FINALES: EstadoFinal[] = ["completada", "no_asistida", "cancelada"];

type CitaConEstado = { estado: EstadoCita; inicio: Date };

export function esEstadoFinal(texto: string): texto is EstadoFinal {
  return (FINALES as string[]).includes(texto);
}

/** Comprueba RN4 y, después, que la cita haya empezado si se completa o no se asistió (FR-016). */
export function revisarCambio(
  cita: CitaConEstado,
  nuevo: EstadoFinal,
  ahora: Date,
): { ok: true } | Rechazo {
  if (cita.estado !== "reservada") return rechazar("ya_no_reservada");
  if (nuevo !== "cancelada" && ahora < cita.inicio) return rechazar("aun_no_empezada");
  return { ok: true };
}

export function accionesPermitidas(cita: CitaConEstado, ahora: Date): EstadoFinal[] {
  return FINALES.filter((estado) => revisarCambio(cita, estado, ahora).ok);
}
