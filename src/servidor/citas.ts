import postgres from "postgres";
import { esEstadoFinal, revisarCambio } from "../dominio/estados-cita.ts";
import { rechazar, rechazarDato, rechazarPorProfesional } from "../dominio/mensajes.ts";
import { revisarCita } from "../dominio/reglas-cita.ts";
import { esFechaValida, esHoraValida } from "../dominio/tiempo.ts";
import type { Campo, CanalCancelacion, Cita, Resultado, Servicio } from "../dominio/tipos.ts";
import { type Contexto, verificarAcceso } from "./acceso.ts";
import { bd } from "./bd.ts";
import { esIdentificador } from "./identificador.ts";
import { conTurno } from "./turno.ts";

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
  if (![profesionalId, servicioId, pacienteId].every(esIdentificador)) {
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

export type CambioDeEstado = { citaId: string; estado: string };

/** Cierra una cita según la secuencia «Cambiar el estado» de data-model.md. */
export async function cambiarEstadoCita(
  contexto: Contexto,
  { citaId, estado }: CambioDeEstado,
): Promise<Resultado<{ cita: Cita }>> {
  const acceso = await verificarAcceso(contexto);
  if (!acceso) return rechazar("acceso_caducado");
  // La pantalla solo ofrece estados finales: cualquier otro valor no procede de ella.
  if (!esIdentificador(citaId) || !esEstadoFinal(estado)) return rechazar("no_encontrado");

  const { clinicaId } = acceso;
  const [localizada] = await bd()<{ profesionalId: string }[]>`
    SELECT profesional_id AS "profesionalId"
    FROM cita WHERE clinica_id = ${clinicaId} AND id = ${citaId}`;
  if (!localizada) return rechazar("no_encontrado");

  return conTurno<Resultado<{ cita: Cita }>>(clinicaId, localizada.profesionalId, async (tx) => {
    // Se vuelve a leer con el turno obtenido: otra persona puede haberla cambiado en la espera.
    const [actual] = await tx<Pick<Cita, "estado" | "inicio">[]>`
      SELECT estado, inicio FROM cita WHERE clinica_id = ${clinicaId} AND id = ${citaId}`;
    if (!actual) return rechazar("no_encontrado");
    const revision = revisarCambio(actual, estado, contexto.reloj());
    if (!revision.ok) return revision;

    // RN9: por aquí solo cancela recepción. El canal no es un dato de entrada.
    const canal: CanalCancelacion | null = estado === "cancelada" ? "recepcion" : null;
    const [cita] = await tx<Cita[]>`
      UPDATE cita SET estado = ${estado}, cancelada_desde = ${canal}
      WHERE clinica_id = ${clinicaId} AND id = ${citaId} AND estado = 'reservada'
      RETURNING id, profesional_id AS "profesionalId", servicio_id AS "servicioId",
                paciente_id AS "pacienteId", inicio, fin, estado`;
    return cita ? { ok: true, cita: { ...cita } } : rechazar("ya_no_reservada");
  });
}
