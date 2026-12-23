import { randomBytes, randomUUID } from "node:crypto";
import type { CanalCancelacion, EstadoCita } from "../../src/dominio/tipos.ts";
import { crearAcceso, huellaDeClave } from "../../src/servidor/acceso.ts";
import { bd } from "../../src/servidor/bd.ts";
import { exigirBasePruebas } from "./base-pruebas.ts";

export type ClinicaDePrueba = Awaited<ReturnType<typeof crearClinica>>;

/** Crea una clínica aislada, con catálogo, un paciente y un acceso vigente según `reloj`. */
export async function crearClinica(reloj: () => Date = () => new Date()) {
  exigirBasePruebas(process.env.DATABASE_URL);
  const sql = bd();
  const id = randomUUID();
  const clave = randomBytes(12).toString("hex");
  const clave_huella = await huellaDeClave(clave);
  await sql`INSERT INTO clinica ${sql({ id, nombre: "Clínica de prueba", clave_huella })}`;

  const profesional = async (nombre: string, especialidad: string) => {
    const fila = { id: randomUUID(), clinica_id: id, nombre, especialidad };
    await sql`INSERT INTO profesional ${sql(fila)}`;
    return { id: fila.id, nombre, especialidad };
  };
  const servicio = async (
    nombre: string,
    especialidad: string,
    duracionMin: number,
    precioCentimos: number,
  ) => {
    const idServicio = randomUUID();
    await sql`
      INSERT INTO servicio (id, clinica_id, nombre, especialidad, duracion_min, precio_centimos)
      VALUES (${idServicio}, ${id}, ${nombre}, ${especialidad}, ${duracionMin}, ${precioCentimos})`;
    return { id: idServicio, nombre, especialidad, duracionMin, precioCentimos };
  };

  const paciente = {
    id: randomUUID(),
    nombre: "Álvaro Núñez",
    telefono: "600 000 001",
    email: "alvaro@example.com",
  };
  await sql`INSERT INTO paciente ${sql({ ...paciente, clinica_id: id })}`;

  const { idAcceso } = await crearAcceso(id, reloj);

  return {
    id,
    clave,
    contexto: { idAcceso, reloj },
    maria: await profesional("María", "Fisioterapia"),
    jorge: await profesional("Jorge", "Fisioterapia"),
    lucia: await profesional("Lucía", "Nutrición"),
    fisioterapia: await servicio("Sesión de fisioterapia", "Fisioterapia", 45, 4000),
    nutricion: await servicio("Consulta de nutrición", "Nutrición", 30, 3500),
    paciente,
  };
}

type DatosDeCita = {
  clinicaId: string;
  profesionalId: string;
  servicioId: string;
  pacienteId: string;
  inicio: Date;
  fin: Date;
  estado: EstadoCita;
  canceladaDesde: CanalCancelacion | null;
};

/**
 * Inserta una cita directamente, sin pasar por las reglas de la aplicación. Si está cancelada y no se
 * indica el canal, es recepción (RN9).
 */
export async function insertarCita(
  clinica: ClinicaDePrueba,
  inicio: Date,
  fin: Date,
  cambios: Partial<DatosDeCita> = {},
): Promise<string> {
  const cita: DatosDeCita = {
    clinicaId: clinica.id,
    profesionalId: clinica.maria.id,
    servicioId: clinica.fisioterapia.id,
    pacienteId: clinica.paciente.id,
    inicio,
    fin,
    estado: "reservada",
    canceladaDesde: cambios.estado === "cancelada" ? "recepcion" : null,
    ...cambios,
  };
  const id = randomUUID();
  await bd()`
    INSERT INTO cita (id, clinica_id, profesional_id, servicio_id, paciente_id, inicio, fin, estado,
                      cancelada_desde)
    VALUES (${id}, ${cita.clinicaId}, ${cita.profesionalId}, ${cita.servicioId},
            ${cita.pacienteId}, ${cita.inicio}, ${cita.fin}, ${cita.estado},
            ${cita.canceladaDesde})`;
  return id;
}
