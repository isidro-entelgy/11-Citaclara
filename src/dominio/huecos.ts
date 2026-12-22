import { estaCerrada, horarioDelDia, INTERVALO } from "./reglas-cita.ts";
import type { EstadoCita } from "./tipos.ts";

const INTERVALO_MS = INTERVALO * 60_000;

export type Hueco = { inicio: Date; fin: Date };

/** `propuesta` es la hora con la que empieza el alta, o `null` si ya no se puede reservar. */
export type HuecoConPropuesta = Hueco & { propuesta: Date | null };

/** RN1: las canceladas y las no asistidas liberan su hueco. */
export function ocupaTiempo(cita: { estado: EstadoCita }): boolean {
  return cita.estado === "reservada" || cita.estado === "completada";
}

/** Horario de atención menos las citas que ocupan tiempo. En fin de semana no hay huecos. */
export function calcularHuecos(fecha: string, citas: (Hueco & { estado: EstadoCita })[]): Hueco[] {
  if (estaCerrada(fecha)) return [];
  const { inicio: apertura, fin: cierre } = horarioDelDia(fecha);
  const huecos: Hueco[] = [];
  let libreDesde = apertura;
  for (const { inicio, fin } of citas
    .filter(ocupaTiempo)
    .sort((a, b) => a.inicio.getTime() - b.inicio.getTime())) {
    if (inicio > libreDesde) huecos.push({ inicio: libreDesde, fin: inicio });
    if (fin > libreDesde) libreDesde = fin;
  }
  if (cierre > libreDesde) huecos.push({ inicio: libreDesde, fin: cierre });
  return huecos;
}

/**
 * Primer cuarto de hora del hueco que no ha pasado (FR-013), o `null` si ya no se puede reservar.
 * El desfase de Madrid es de horas enteras, así que sus cuartos coinciden con los de UTC.
 */
export function horaPropuesta({ inicio, fin }: Hueco, ahora: Date): Date | null {
  const desde = Math.max(inicio.getTime(), ahora.getTime());
  const propuesta = new Date(Math.ceil(desde / INTERVALO_MS) * INTERVALO_MS);
  return propuesta < fin ? propuesta : null;
}

export function proponerHoras(huecos: Hueco[], ahora: Date): HuecoConPropuesta[] {
  return huecos.map(({ inicio, fin }) => ({
    inicio,
    fin,
    propuesta: horaPropuesta({ inicio, fin }, ahora),
  }));
}

/** El primero que todavía se puede reservar. Los huecos llegan en orden. */
export function siguienteHueco(huecos: HuecoConPropuesta[]): HuecoConPropuesta | undefined {
  return huecos.find((hueco) => hueco.propuesta);
}
