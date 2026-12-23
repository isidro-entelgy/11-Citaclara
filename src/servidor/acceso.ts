import { createHash, randomBytes, scrypt } from "node:crypto";
import { promisify } from "node:util";
import { rechazar } from "../dominio/mensajes.ts";
import type { Resultado } from "../dominio/tipos.ts";
import { bd } from "./bd.ts";

const DURACION_MS = 12 * 60 * 60 * 1000;
const derivar = promisify<string, string, number, Buffer>(scrypt);

/** Lo que recibe toda función del servidor: quién llama y qué hora es. */
export type Contexto = {
  idAcceso: string | undefined;
  reloj: () => Date;
};

export type Acceso = { clinicaId: string; caducaEn: Date };

/** Con una sal secreta común se puede localizar la clínica solo con su clave (D7). */
export async function huellaDeClave(clave: string): Promise<Buffer> {
  const sal = process.env.CLAVE_SAL;
  if (!sal) throw new Error("Falta CLAVE_SAL. Copia .env.example como .env.local.");
  return derivar(clave, sal, 32);
}

function huellaDeAcceso(idAcceso: string): Buffer {
  return createHash("sha256").update(idAcceso).digest();
}

/** Crea un acceso de 12 horas. El identificador solo se conoce aquí: la base guarda su huella. */
export async function crearAcceso(
  clinicaId: string,
  reloj: () => Date,
): Promise<{ idAcceso: string; caducaEn: Date }> {
  const idAcceso = randomBytes(32).toString("base64url");
  const caducaEn = new Date(reloj().getTime() + DURACION_MS);
  await bd()`
    INSERT INTO acceso (huella, clinica_id, caduca_en)
    VALUES (${huellaDeAcceso(idAcceso)}, ${clinicaId}, ${caducaEn})`;
  return { idAcceso, caducaEn };
}

/** Abre un acceso a la clínica que tiene esa clave. El rechazo no revela nada de ninguna. */
export async function entrar(
  clave: string,
  reloj: () => Date,
): Promise<Resultado<{ idAcceso: string; caducaEn: Date }>> {
  const [clinica] = await bd()<{ id: string }[]>`
    SELECT id FROM clinica WHERE clave_huella = ${await huellaDeClave(clave)}`;
  if (!clinica) return rechazar("clave_incorrecta");
  return { ok: true, ...(await crearAcceso(clinica.id, reloj)) };
}

/** Anula el acceso: una copia de la cookie deja de servir. Repetirlo no falla. */
export async function salir({ idAcceso }: Contexto): Promise<void> {
  if (!idAcceso) return;
  await bd()`DELETE FROM acceso WHERE huella = ${huellaDeAcceso(idAcceso)}`;
}

/** Devuelve la clínica del acceso, o `null` si no existe o ha caducado. Nunca lo prolonga. */
export async function verificarAcceso({ idAcceso, reloj }: Contexto): Promise<Acceso | null> {
  if (!idAcceso) return null;
  const [acceso] = await bd()<Acceso[]>`
    SELECT clinica_id AS "clinicaId", caduca_en AS "caducaEn"
    FROM acceso
    WHERE huella = ${huellaDeAcceso(idAcceso)} AND caduca_en > ${reloj()}`;
  return acceso ? { ...acceso } : null;
}
