import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, onTestFinished, test } from "vitest";
import { migrar } from "../../scripts/migrar.ts";
import { instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import type { CanalCancelacion, EstadoCita } from "../../src/dominio/tipos.ts";
import { bd } from "../../src/servidor/bd.ts";
import { crearBaseTemporal, exigirBasePruebas } from "../utilidades/base-pruebas.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const a = (hora: string) => instanteEnMadrid("2027-01-12", hora);

let clinica: ClinicaDePrueba;

beforeAll(async () => {
  clinica = await crearClinica();
});

describe("[RN1] solapes", () => {
  const SOLAPE = { code: "23P01", constraint_name: "cita_sin_solape" };

  beforeAll(async () => {
    await insertarCita(clinica, a("10:00"), a("11:00"));
  });

  test.each([
    ["coincide exactamente", "10:00", "11:00"],
    ["empieza dentro", "10:30", "11:30"],
    ["termina dentro", "09:30", "10:15"],
    ["la contiene", "09:30", "11:30"],
    ["está contenida", "10:15", "10:45"],
  ])("[RN1] la base rechaza una cita que %s", async (_caso, inicio, fin) => {
    await expect(insertarCita(clinica, a(inicio), a(fin))).rejects.toMatchObject(SOLAPE);
    await expect(
      insertarCita(clinica, a(inicio), a(fin), { estado: "completada" }),
    ).rejects.toMatchObject(SOLAPE);
  });

  test("[RN1] acepta citas contiguas, de otro profesional o que no ocupan tiempo", async () => {
    await insertarCita(clinica, a("09:15"), a("10:00"));
    await insertarCita(clinica, a("11:00"), a("11:45"));
    await insertarCita(clinica, a("10:00"), a("11:00"), { profesionalId: clinica.jorge.id });
    await insertarCita(clinica, a("10:00"), a("11:00"), { estado: "cancelada" });
    await insertarCita(clinica, a("10:00"), a("11:00"), { estado: "no_asistida" });
  });

  test("[RN1] una cita completada también ocupa tiempo", async () => {
    await insertarCita(clinica, a("13:00"), a("14:00"), { estado: "completada" });
    await expect(insertarCita(clinica, a("13:30"), a("14:30"))).rejects.toMatchObject(SOLAPE);
  });

  test("[RN1] una cita cancelada no puede recuperar un hueco ya ocupado", async () => {
    const id = await insertarCita(clinica, a("10:00"), a("11:00"), { estado: "cancelada" });
    await expect(
      bd()`UPDATE cita SET estado = 'reservada', cancelada_desde = NULL WHERE id = ${id}`.execute(),
    ).rejects.toMatchObject(SOLAPE);
  });
});

test.each(["16:07", "16:01", "16:14:59"])(
  "[RN8] la base rechaza empezar a las %s",
  async (hora) => {
    await expect(insertarCita(clinica, a(hora), a("17:00"))).rejects.toMatchObject({
      code: "23514",
      constraint_name: "cita_cuarto_de_hora",
    });
  },
);

test("[RN8] acepta en punto, y cuarto, y media y menos cuarto", async () => {
  for (const [inicio, fin] of [
    ["16:00", "16:15"],
    ["16:15", "16:30"],
    ["16:30", "16:45"],
    ["16:45", "17:00"],
  ] as const) {
    await insertarCita(clinica, a(inicio), a(fin));
  }
});

test("[RN4] la base rechaza un estado desconocido", async () => {
  await expect(
    insertarCita(clinica, a("18:00"), a("18:45"), { estado: "pendiente" as EstadoCita }),
  ).rejects.toMatchObject({ code: "23514", constraint_name: "cita_estado_conocido" });
});

describe("[RN9] canal de cancelación", () => {
  const CANAL_SI_CANCELADA = { code: "23514", constraint_name: "cita_canal_si_cancelada" };

  test.each(["recepcion", "portal", "email"] as const)(
    "[RN9] la base acepta una cancelada por el canal %s",
    async (canceladaDesde) => {
      await insertarCita(clinica, a("18:00"), a("18:45"), { estado: "cancelada", canceladaDesde });
    },
  );

  test("[RN9] la base rechaza una cancelada sin canal", async () => {
    await expect(
      insertarCita(clinica, a("18:00"), a("18:45"), { estado: "cancelada", canceladaDesde: null }),
    ).rejects.toMatchObject(CANAL_SI_CANCELADA);
  });

  test.each(["reservada", "completada", "no_asistida"] as const)(
    "[RN9] la base rechaza un canal en una cita %s",
    async (estado) => {
      await expect(
        insertarCita(clinica, a("18:00"), a("18:45"), { estado, canceladaDesde: "recepcion" }),
      ).rejects.toMatchObject(CANAL_SI_CANCELADA);
    },
  );

  test("[RN9] la base rechaza un canal desconocido", async () => {
    await expect(
      insertarCita(clinica, a("18:00"), a("18:45"), {
        estado: "cancelada",
        canceladaDesde: "telefono" as CanalCancelacion,
      }),
    ).rejects.toMatchObject({ code: "23514", constraint_name: "cita_canal_conocido" });
  });

  test("[RN9] la migración pone recepción en las ya canceladas y no toca nada más", async () => {
    const { url, sql, borrar } = await crearBaseTemporal();
    onTestFinished(borrar);
    // Se deja la base como estaba antes de la migración. Las restricciones se van con la columna.
    await sql`ALTER TABLE cita DROP COLUMN cancelada_desde`;
    await sql`DELETE FROM migracion WHERE nombre = '004_canal_cancelacion.sql'`;
    const [clinicaId, profesionalId, servicioId, pacienteId] = Array.from({ length: 4 }, () =>
      randomUUID(),
    ) as [string, string, string, string];
    await sql`
      INSERT INTO clinica (id, nombre, clave_huella) VALUES (${clinicaId}, 'Antigua', '\\x01')`;
    await sql`
      INSERT INTO profesional (id, clinica_id, nombre, especialidad)
      VALUES (${profesionalId}, ${clinicaId}, 'María', 'Fisioterapia')`;
    await sql`
      INSERT INTO servicio (id, clinica_id, nombre, especialidad, duracion_min, precio_centimos)
      VALUES (${servicioId}, ${clinicaId}, 'Sesión', 'Fisioterapia', 45, 4000)`;
    await sql`
      INSERT INTO paciente (id, clinica_id, nombre, telefono)
      VALUES (${pacienteId}, ${clinicaId}, 'Ana', '1')`;
    for (const [hora, estado] of [
      ["10:00", "reservada"],
      ["11:00", "completada"],
      ["12:00", "cancelada"],
      ["13:00", "no_asistida"],
    ] as const) {
      const fin = new Date(a(hora).getTime() + 45 * 60_000);
      await sql`
        INSERT INTO cita (clinica_id, profesional_id, servicio_id, paciente_id, inicio, fin, estado)
        VALUES (${clinicaId}, ${profesionalId}, ${servicioId}, ${pacienteId}, ${a(hora)}, ${fin},
                ${estado})`;
    }
    const antes = await sql`SELECT * FROM cita ORDER BY inicio`;

    expect(await migrar(url)).toEqual(["004_canal_cancelacion.sql"]);
    expect([...(await sql`SELECT * FROM cita ORDER BY inicio`)]).toEqual(
      antes.map((cita) => ({
        ...cita,
        cancelada_desde: cita.estado === "cancelada" ? "recepcion" : null,
      })),
    );
  }, 30_000);
});

test("[RN3] la base rechaza un fin que no es posterior al inicio", async () => {
  await expect(insertarCita(clinica, a("18:00"), a("18:00"))).rejects.toMatchObject({
    code: "23514",
    constraint_name: "cita_fin_posterior",
  });
});

test("[FR-019] la base rechaza citas que mezclan clínicas", async () => {
  const otra = await crearClinica();
  for (const ajeno of [
    { profesionalId: otra.maria.id },
    { servicioId: otra.fisioterapia.id },
    { pacienteId: otra.paciente.id },
    { clinicaId: otra.id },
  ]) {
    await expect(insertarCita(clinica, a("18:00"), a("18:45"), ajeno)).rejects.toMatchObject({
      code: "23503",
    });
  }
});

test("[RN1] repetir las migraciones no cambia nada", async () => {
  const foto = async () => ({
    migraciones: await bd()`SELECT * FROM migracion ORDER BY nombre`,
    columnas: await bd()`
      SELECT table_name, column_name, data_type, is_nullable, column_default
      FROM information_schema.columns WHERE table_schema = 'public'
      ORDER BY table_name, ordinal_position`,
    restricciones: await bd()`
      SELECT conname, pg_get_constraintdef(oid) AS definicion
      FROM pg_constraint WHERE connamespace = 'public'::regnamespace ORDER BY conname, oid`,
  });
  const antes = await foto();
  expect(antes.migraciones).toHaveLength(4);

  const url = exigirBasePruebas(process.env.DATABASE_URL);
  expect(await Promise.all([migrar(url), migrar(url)])).toEqual([[], []]);
  expect(await foto()).toEqual(antes);
});
