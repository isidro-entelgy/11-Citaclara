import type { TransactionSql } from "postgres";
import { rechazar } from "../dominio/mensajes.ts";
import type { Profesional, Rechazo } from "../dominio/tipos.ts";
import { bd } from "./bd.ts";

/**
 * Ejecuta `escribir` en una transacción que antes bloquea al profesional. Toda escritura en la agenda
 * pasa por aquí: así se atienden de una en una y no se interbloquean. La garantía de RN1 es la
 * restricción `cita_sin_solape`, no este turno.
 *
 * `clinicaId` debe proceder de un acceso verificado.
 */
export async function conTurno<T>(
  clinicaId: string,
  profesionalId: string,
  escribir: (tx: TransactionSql, profesional: Profesional) => Promise<T>,
): Promise<T | Rechazo> {
  const resultado = await bd().begin(async (tx): Promise<{ valor: T | Rechazo }> => {
    const [profesional] = await tx<Profesional[]>`
      SELECT id, nombre, especialidad
      FROM profesional
      WHERE clinica_id = ${clinicaId} AND id = ${profesionalId}
      FOR NO KEY UPDATE`;
    if (!profesional) return { valor: rechazar("no_encontrado") };
    return { valor: await escribir(tx, profesional) };
  });
  return (resultado as { valor: T | Rechazo }).valor;
}
