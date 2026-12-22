import { rechazar } from "../dominio/mensajes.ts";
import type { Profesional, Resultado, Servicio } from "../dominio/tipos.ts";
import { type Contexto, verificarAcceso } from "./acceso.ts";
import { bd } from "./bd.ts";

/** Profesionales y servicios de la clínica, por nombre. */
export async function obtenerCatalogo(
  contexto: Contexto,
): Promise<Resultado<{ profesionales: Profesional[]; servicios: Servicio[] }>> {
  const acceso = await verificarAcceso(contexto);
  if (!acceso) return rechazar("acceso_caducado");
  const [profesionales, servicios] = await Promise.all([
    bd()<Profesional[]>`
      SELECT id, nombre, especialidad
      FROM profesional
      WHERE clinica_id = ${acceso.clinicaId}
      ORDER BY nombre, id`,
    bd()<Servicio[]>`
      SELECT id, nombre, especialidad, duracion_min AS "duracionMin",
             precio_centimos AS "precioCentimos"
      FROM servicio
      WHERE clinica_id = ${acceso.clinicaId}
      ORDER BY nombre, id`,
  ]);
  return { ok: true, profesionales: [...profesionales], servicios: [...servicios] };
}
