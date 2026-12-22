import { rechazar } from "../dominio/mensajes.ts";
import type { Profesional, Resultado } from "../dominio/tipos.ts";
import { type Contexto, verificarAcceso } from "./acceso.ts";
import { bd } from "./bd.ts";

/** Profesionales de la clínica, por nombre. */
export async function obtenerProfesionales(
  contexto: Contexto,
): Promise<Resultado<{ profesionales: Profesional[] }>> {
  const acceso = await verificarAcceso(contexto);
  if (!acceso) return rechazar("acceso_caducado");
  const profesionales = await bd()<Profesional[]>`
    SELECT id, nombre, especialidad
    FROM profesional
    WHERE clinica_id = ${acceso.clinicaId}
    ORDER BY nombre, id`;
  return { ok: true, profesionales: [...profesionales] };
}
