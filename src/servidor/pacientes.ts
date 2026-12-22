import { rechazar, rechazarDato } from "../dominio/mensajes.ts";
import type { Paciente, Resultado } from "../dominio/tipos.ts";
import { type Contexto, verificarAcceso } from "./acceso.ts";
import { bd } from "./bd.ts";

const LIMITE = 20;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type PacienteEncontrado = Pick<Paciente, "id" | "nombre" | "telefono">;

/** Busca por parte del nombre, sin distinguir tildes ni mayúsculas, o por parte del teléfono. */
export async function buscarPacientes(
  contexto: Contexto,
  texto: string,
): Promise<Resultado<{ pacientes: PacienteEncontrado[]; hayMas: boolean }>> {
  const acceso = await verificarAcceso(contexto);
  if (!acceso) return rechazar("acceso_caducado");

  const nombre = texto.normalize("NFC").trim();
  if (!nombre) return { ok: true, pacientes: [], hayMas: false };
  // Con letras no es un teléfono: «Ana 2» no debe encontrar todos los que contienen un 2.
  const cifras = /\p{L}/u.test(nombre) ? "" : nombre.replace(/\D/g, "");

  // Se pide una ficha de más para saber si quedan otras sin mostrar.
  const filas = await bd()<PacienteEncontrado[]>`
    SELECT id, nombre, telefono
    FROM paciente
    WHERE clinica_id = ${acceso.clinicaId}
      AND (
        strpos(lower(unaccent(nombre)), lower(unaccent(${nombre}))) > 0
        OR (${cifras} <> '' AND strpos(regexp_replace(telefono, '[^0-9]', '', 'g'), ${cifras}) > 0)
      )
    ORDER BY nombre, telefono, id
    LIMIT ${LIMITE + 1}`;
  return { ok: true, pacientes: filas.slice(0, LIMITE), hayMas: filas.length > LIMITE };
}

export type DatosDePaciente = { nombre: string; telefono: string; email?: string };

export async function crearPaciente(
  contexto: Contexto,
  datos: DatosDePaciente,
): Promise<Resultado<{ paciente: Paciente }>> {
  const acceso = await verificarAcceso(contexto);
  if (!acceso) return rechazar("acceso_caducado");

  const nombre = datos.nombre.normalize("NFC").trim();
  const telefono = datos.telefono.trim();
  const email = datos.email?.trim() || null;
  if (!nombre) return rechazarDato("nombre");
  if (!telefono) return rechazarDato("telefono");
  if (email && !EMAIL.test(email)) return rechazarDato("email");

  const [fila] = await bd()<{ id: string }[]>`
    INSERT INTO paciente (clinica_id, nombre, telefono, email)
    VALUES (${acceso.clinicaId}, ${nombre}, ${telefono}, ${email})
    RETURNING id`;
  if (!fila) throw new Error("La ficha no se ha guardado.");
  return { ok: true, paciente: { id: fila.id, nombre, telefono, email } };
}
