import postgres from "postgres";
import { rechazar, rechazarDato, rechazarPorProfesional } from "../dominio/mensajes.ts";
import { revisarCita } from "../dominio/reglas-cita.ts";
import { esFechaValida, esHoraValida } from "../dominio/tiempo.ts";
import type { Campo, Cita, Resultado, Servicio } from "../dominio/tipos.ts";
import { type Contexto, verificarAcceso } from "./acceso.ts";
import { conTurno } from "./turno.ts";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** `fecha` es AAAA-MM-DD y `hora` es HH:MM, ambas en hora de Madrid. */
export type DatosDeCita = {
  profesionalId: string;
  servicioId: string;
  pacienteId: string;
  fecha: string;
  hora: string;
};

function campoNoValido(datos: DatosDeCita): Campo | null {
  if (!datos.profesionalId) return "profesional";
  if (!datos.servicioId) return "servicio";
  if (!datos.pacienteId) return "paciente";
  if (!esFechaValida(datos.fecha)) return "fecha";
  if (!esHoraValida(datos.hora)) return "hora";
  return null;
}

function esSolape(error: unknown): boolean {
  return (
    error instanceof postgres.PostgresError &&
    error.code === "23P01" &&
    error.constraint_name === "cita_sin_solape"
  );
}

/** Registra una cita según la secuencia «Registrar una cita» de data-model.md. */
export async function crearCita(
  contexto: Contexto,
  datos: DatosDeCita,
): Promise<Resultado<{ cita: Cita }>> {
  const acceso = await verificarAcceso(contexto);
  if (!acceso) return rechazar("acceso_caducado");
  const campo = campoNoValido(datos);
  if (campo) return rechazarDato(campo);

  const { clinicaId } = acceso;
  const { profesionalId, servicioId, pacienteId, fecha, hora } = datos;
  if (![profesionalId, servicioId, pacienteId].every((id) => UUID.test(id))) {
    return rechazar("no_encontrado");
  }

  let nombreProfesional = "";
  try {
    return await conTurno<Resultado<{ cita: Cita }>>(
      clinicaId,
      profesionalId,
      async (tx, profesional) => {
        nombreProfesional = profesional.nombre;
        const [servicio] = await tx<Servicio[]>`
          SELECT id, nombre, especialidad, duracion_min AS "duracionMin",
                 precio_centimos AS "precioCentimos"
          FROM servicio WHERE clinica_id = ${clinicaId} AND id = ${servicioId}`;
        const [paciente] = await tx`
          SELECT id FROM paciente WHERE clinica_id = ${clinicaId} AND id = ${pacienteId}`;
        if (!servicio || !paciente) return rechazar("no_encontrado");

        // La hora se toma ahora, con el turno ya obtenido: puede haber pasado durante la espera.
        const ahora = contexto.reloj();
        const revision = revisarCita({ profesional, servicio, fecha, hora, ahora });
        if (!revision.ok) return revision;

        const [cita] = await tx<Cita[]>`
          INSERT INTO cita (clinica_id, profesional_id, servicio_id, paciente_id, inicio, fin)
          VALUES (${clinicaId}, ${profesionalId}, ${servicioId}, ${pacienteId},
                  ${revision.inicio}, ${revision.fin})
          RETURNING id, profesional_id AS "profesionalId", servicio_id AS "servicioId",
                    paciente_id AS "pacienteId", inicio, fin, estado`;
        if (!cita) throw new Error("La cita no se ha guardado.");
        return { ok: true, cita: { ...cita } };
      },
    );
  } catch (error) {
    // Cualquier otro error es un fallo inesperado y no debe presentarse como un hueco ocupado.
    if (esSolape(error)) return rechazarPorProfesional("hueco_ocupado", nombreProfesional);
    throw error;
  }
}
