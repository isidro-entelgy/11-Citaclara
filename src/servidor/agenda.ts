import {
  calcularHuecos,
  type HuecoConPropuesta,
  ocupaTiempo,
  proponerHoras,
} from "../dominio/huecos.ts";
import { rechazar, rechazarDato } from "../dominio/mensajes.ts";
import { estaCerrada } from "../dominio/reglas-cita.ts";
import { esFechaValida, limitesDelDia } from "../dominio/tiempo.ts";
import type { CanalCancelacion, EstadoCita, Profesional, Resultado } from "../dominio/tipos.ts";
import { type Contexto, verificarAcceso } from "./acceso.ts";
import { bd } from "./bd.ts";
import { esIdentificador } from "./identificador.ts";

export type CitaDeAgenda = {
  id: string;
  inicio: Date;
  fin: Date;
  estado: EstadoCita;
  /** RN9: solo en las canceladas. */
  canceladaDesde: CanalCancelacion | null;
  paciente: string;
  servicio: string;
};

export type Agenda = {
  profesional: Profesional;
  fecha: string;
  cerrada: boolean;
  citas: CitaDeAgenda[];
  huecos: HuecoConPropuesta[];
  /** Citas canceladas y no asistidas. */
  noOcupan: CitaDeAgenda[];
};

/** Agenda de un profesional en un día (AAAA-MM-DD) de Madrid, en orden cronológico. */
export async function obtenerAgenda(
  contexto: Contexto,
  profesionalId: string,
  fecha: string,
): Promise<Resultado<{ agenda: Agenda }>> {
  const acceso = await verificarAcceso(contexto);
  if (!acceso) return rechazar("acceso_caducado");
  if (!esFechaValida(fecha)) return rechazarDato("fecha");
  if (!esIdentificador(profesionalId)) return rechazar("no_encontrado");

  const { clinicaId } = acceso;
  const { desde, hasta } = limitesDelDia(fecha);
  const [[profesional], filas] = await Promise.all([
    bd()<Profesional[]>`
      SELECT id, nombre, especialidad
      FROM profesional
      WHERE clinica_id = ${clinicaId} AND id = ${profesionalId}`,
    bd()<CitaDeAgenda[]>`
      SELECT c.id, c.inicio, c.fin, c.estado, c.cancelada_desde AS "canceladaDesde",
             p.nombre AS paciente, s.nombre AS servicio
      FROM cita c
        JOIN paciente p ON p.id = c.paciente_id
        JOIN servicio s ON s.id = c.servicio_id
      WHERE c.clinica_id = ${clinicaId} AND c.profesional_id = ${profesionalId}
        AND c.inicio >= ${desde} AND c.inicio < ${hasta}
      ORDER BY c.inicio, c.id`,
  ]);
  if (!profesional) return rechazar("no_encontrado");

  return {
    ok: true,
    agenda: {
      profesional: { ...profesional },
      fecha,
      cerrada: estaCerrada(fecha),
      citas: filas.filter(ocupaTiempo),
      huecos: proponerHoras(calcularHuecos(fecha, filas), contexto.reloj()),
      noOcupan: filas.filter((cita) => !ocupaTiempo(cita)),
    },
  };
}
