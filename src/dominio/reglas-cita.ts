import { Temporal } from "temporal-polyfill";
import { rechazar, rechazarPorProfesional } from "./mensajes.ts";
import { instanteEnMadrid } from "./tiempo.ts";
import type { Profesional, Rechazo, Servicio } from "./tipos.ts";

// RN7 y RN8, en minutos desde la medianoche de Madrid.
const APERTURA = 9 * 60;
const CIERRE = 20 * 60;
export const INTERVALO = 15;

const minutosDe = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
const dosCifras = (n: number) => String(n).padStart(2, "0");

const comoHora = (minutos: number) =>
  `${dosCifras(Math.floor(minutos / 60))}:${dosCifras(minutos % 60)}`;

/** RN7: sábados y domingos. */
export function estaCerrada(fecha: string): boolean {
  return Temporal.PlainDate.from(fecha).dayOfWeek > 5;
}

/** RN7: apertura y cierre de un día en que se atiende. */
export function horarioDelDia(fecha: string): { inicio: Date; fin: Date } {
  return {
    inicio: instanteEnMadrid(fecha, comoHora(APERTURA)),
    fin: instanteEnMadrid(fecha, comoHora(CIERRE)),
  };
}

/** Horas (HH:MM) que se ofrecen en el alta: los cuartos de hora con la clínica abierta. */
export function horasDeInicio(): string[] {
  return Array.from({ length: (CIERRE - APERTURA) / INTERVALO }, (_, i) =>
    comoHora(APERTURA + i * INTERVALO),
  );
}

/** RN6 */
export function ofrece(profesional: Profesional, servicio: Servicio): boolean {
  return profesional.especialidad === servicio.especialidad;
}

/** RN3 */
export function calcularFin(inicio: Date, servicio: Servicio): Date {
  return new Date(inicio.getTime() + servicio.duracionMin * 60_000);
}

/**
 * Comprueba RN6, RN8, RN7 y RN2, en ese orden, y calcula el intervalo de la cita. RN1 no se puede
 * comprobar aquí: la garantiza la base de datos. `fecha` y `hora` deben tener un formato válido.
 */
export function revisarCita(cita: {
  profesional: Profesional;
  servicio: Servicio;
  fecha: string;
  hora: string;
  ahora: Date;
}): { ok: true; inicio: Date; fin: Date } | Rechazo {
  const { profesional, servicio, fecha, hora, ahora } = cita;
  if (!ofrece(profesional, servicio)) {
    return rechazarPorProfesional("servicio_no_corresponde", profesional.nombre);
  }

  const minutos = minutosDe(hora);
  if (minutos % INTERVALO !== 0) return rechazar("inicio_no_permitido");
  if (estaCerrada(fecha)) return rechazar("clinica_cerrada");
  if (minutos < APERTURA || minutos + servicio.duracionMin > CIERRE) {
    return rechazar("fuera_de_horario");
  }

  const inicio = instanteEnMadrid(fecha, hora);
  if (inicio < ahora) return rechazar("hora_pasada");
  return { ok: true, inicio, fin: calcularFin(inicio, servicio) };
}
