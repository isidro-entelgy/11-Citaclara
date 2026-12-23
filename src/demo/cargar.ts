import postgres, { type Sql, type TransactionSql } from "postgres";
import { limitesDelDia, sumarDias } from "../dominio/tiempo.ts";
import type { EstadoCita } from "../dominio/tipos.ts";
import { huellaDeClave } from "../servidor/acceso.ts";
import { DIAS_PASADOS, generarDemo, ID_CLINICA } from "./generador.ts";

const LONGITUD_MINIMA = 16;

export type OpcionesDeCarga = {
  /** Solo es obligatoria en la primera carga. */
  clave: string | undefined;
  /** AAAA-MM-DD. Como la semilla, solo se aplica en la primera carga. */
  fecha: string;
  semilla: string;
};

export type ResumenDeCarga = {
  /** Las de la primera carga, que pueden no ser las indicadas. */
  semilla: string;
  fecha: string;
  anadidos: Record<"clinicas" | "profesionales" | "servicios" | "pacientes" | "citas", number>;
  /** Citas de la demostración que se solaparían con otra existente. */
  omitidas: number;
  /** Citas guardadas de las 8 semanas anteriores a la fecha de referencia. */
  pasado: Record<EstadoCita, number>;
};

type Origen = { semilla: string; fecha: string };

async function leerOrigen(tx: TransactionSql): Promise<Origen | undefined> {
  const [origen] = await tx<Origen[]>`
    SELECT demo_semilla AS semilla, demo_fecha_referencia::text AS fecha
    FROM clinica WHERE id = ${ID_CLINICA}`;
  return origen;
}

/** Crea la clínica si no existe. Si otra carga la está creando, espera y no añade nada. */
async function crearClinica(tx: TransactionSql, opciones: OpcionesDeCarga): Promise<number> {
  const { clave, fecha, semilla } = opciones;
  if (!clave || clave.length < LONGITUD_MINIMA) {
    throw new Error(
      `la primera carga necesita en CLAVE_DEMO una clave de ${LONGITUD_MINIMA} caracteres como mínimo.`,
    );
  }
  const { nombre } = generarDemo(semilla, fecha).clinica;
  try {
    const { count } = await tx`
      INSERT INTO clinica (id, nombre, clave_huella, demo_semilla, demo_fecha_referencia)
      VALUES (${ID_CLINICA}, ${nombre}, ${await huellaDeClave(clave)}, ${semilla}, ${fecha})
      ON CONFLICT (id) DO NOTHING`;
    return count;
  } catch (error) {
    if (error instanceof postgres.PostgresError && error.code === "23505") {
      throw new Error("otra clínica ya usa la clave de CLAVE_DEMO. Elige una distinta.");
    }
    throw error;
  }
}

/**
 * Carga Clínica Eleva o completa lo que le falte, sin cambiar nada de lo existente (FR-026). Todo
 * ocurre en una transacción: se carga completo o no se carga nada.
 */
export async function cargarDemo(sql: Sql, opciones: OpcionesDeCarga): Promise<ResumenDeCarga> {
  const resumen = await sql.begin(async (tx): Promise<ResumenDeCarga> => {
    const clinicas = (await leerOrigen(tx)) ? 0 : await crearClinica(tx, opciones);
    const origen = await leerOrigen(tx);
    if (!origen) throw new Error("la clínica no se ha guardado.");
    const { semilla, fecha } = origen;
    const demo = generarDemo(semilla, fecha);
    const clinica_id = ID_CLINICA;

    const profesionales = await tx`
      INSERT INTO profesional ${tx(demo.profesionales.map((p) => ({ ...p, clinica_id })))}
      ON CONFLICT DO NOTHING`;
    // Profesional primero, cita después: el mismo turno que el resto de escrituras de la agenda.
    await tx`
      SELECT id FROM profesional WHERE clinica_id = ${clinica_id}
      ORDER BY id FOR NO KEY UPDATE`;

    const servicios = await tx`
      INSERT INTO servicio ${tx(
        demo.servicios.map(({ duracionMin, precioCentimos, ...s }) => ({
          ...s,
          clinica_id,
          duracion_min: duracionMin,
          precio_centimos: precioCentimos,
        })),
      )}
      ON CONFLICT DO NOTHING`;
    const pacientes = await tx`
      INSERT INTO paciente ${tx(demo.pacientes.map((p) => ({ ...p, clinica_id })))}
      ON CONFLICT DO NOTHING`;

    const [existentes] = await tx<{ total: number }[]>`
      SELECT count(*)::int AS total FROM cita WHERE id IN ${tx(demo.citas.map((c) => c.id))}`;
    // Sin indicar el conflicto, abarca tanto las que ya están como las que solaparían con otra.
    const citas = await tx`
      INSERT INTO cita ${tx(
        demo.citas.map(({ profesionalId, servicioId, pacienteId, ...c }) => ({
          ...c,
          clinica_id,
          profesional_id: profesionalId,
          servicio_id: servicioId,
          paciente_id: pacienteId,
          // RN9: fuera del generador, para no alterar la historia que determina la semilla.
          cancelada_desde: c.estado === "cancelada" ? "recepcion" : null,
        })),
      )}
      ON CONFLICT DO NOTHING`;

    const { desde } = limitesDelDia(sumarDias(fecha, -DIAS_PASADOS));
    const { desde: hasta } = limitesDelDia(fecha);
    const reparto = await tx<{ estado: EstadoCita; total: number }[]>`
      SELECT estado, count(*)::int AS total FROM cita
      WHERE clinica_id = ${clinica_id} AND inicio >= ${desde} AND inicio < ${hasta}
      GROUP BY estado`;
    const pasado = { completada: 0, no_asistida: 0, cancelada: 0, reservada: 0 };
    for (const { estado, total } of reparto) pasado[estado] = total;

    return {
      semilla,
      fecha,
      anadidos: {
        clinicas,
        profesionales: profesionales.count,
        servicios: servicios.count,
        pacientes: pacientes.count,
        citas: citas.count,
      },
      omitidas: demo.citas.length - (existentes?.total ?? 0) - citas.count,
      pasado,
    };
  });
  return resumen as ResumenDeCarga;
}
