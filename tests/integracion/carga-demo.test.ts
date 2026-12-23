import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import type { Sql } from "postgres";
import { afterAll, beforeAll, describe, expect, onTestFinished, test, vi } from "vitest";
import { cargarDemo } from "../../src/demo/cargar.ts";
import { generarDemo } from "../../src/demo/generador.ts";
import { enMadrid, instanteEnMadrid, sumarDias } from "../../src/dominio/tiempo.ts";
import { crearAcceso, entrar, huellaDeClave } from "../../src/servidor/acceso.ts";
import { bd } from "../../src/servidor/bd.ts";
import { cambiarEstadoCita, crearCita } from "../../src/servidor/citas.ts";
import { crearBaseTemporal } from "../utilidades/base-pruebas.ts";

// Crear, migrar y borrar una base cuesta más de un segundo, y más con el equipo ocupado.
vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });

const CLAVE = "clave-de-prueba-eleva";
const FECHA = "2027-01-12";
const OPCIONES = { clave: CLAVE, fecha: FECHA, semilla: "eleva" };
const TABLAS = ["clinica", "profesional", "servicio", "paciente", "cita", "acceso"];

async function baseVacia() {
  const base = await crearBaseTemporal();
  onTestFinished(base.borrar);
  return base;
}

/** Todo el contenido, campo a campo. */
async function foto(sql: Sql) {
  const tablas: Record<string, unknown[]> = {};
  for (const tabla of TABLAS) {
    tablas[tabla] = [...(await sql`SELECT * FROM ${sql(tabla)} t ORDER BY t::text`)];
  }
  return tablas;
}

async function contarSolapes(sql: Sql): Promise<number> {
  const [fila] = await sql<{ total: number }[]>`
    SELECT count(*)::int AS total
    FROM cita a JOIN cita b ON a.profesional_id = b.profesional_id AND a.id < b.id
      AND a.inicio < b.fin AND b.inicio < a.fin
    WHERE a.estado IN ('reservada', 'completada') AND b.estado IN ('reservada', 'completada')`;
  return fila?.total ?? -1;
}

test("[H5-E1] [H5-E3] [SC-002] [FR-022] la primera carga guarda la clínica completa y sin solapes", async () => {
  const { sql } = await baseVacia();
  const resumen = await cargarDemo(sql, OPCIONES);
  const demo = generarDemo("eleva", FECHA);
  const guardado = await foto(sql);

  expect(guardado.clinica).toEqual([
    expect.objectContaining({
      nombre: "Clínica Eleva",
      demo_semilla: "eleva",
      clave_huella: await huellaDeClave(CLAVE),
    }),
  ]);
  expect(guardado.profesional).toHaveLength(3);
  expect(guardado.servicio).toHaveLength(4);
  expect(guardado.paciente).toHaveLength(40);
  expect(guardado.cita).toHaveLength(demo.citas.length);

  expect(resumen).toMatchObject({
    semilla: "eleva",
    fecha: FECHA,
    anadidos: {
      clinicas: 1,
      profesionales: 3,
      servicios: 4,
      pacientes: 40,
      citas: demo.citas.length,
    },
    omitidas: 0,
  });
  const cerradas = demo.citas.filter((c) => c.estado !== "reservada");
  const { completada, cancelada, no_asistida, reservada } = resumen.pasado;
  expect(reservada).toBe(0);
  expect(completada + cancelada + no_asistida).toBe(cerradas.length);
  expect(await contarSolapes(sql)).toBe(0);
});

test("[FR-023] [RN9] todas las canceladas de la demostración tienen el canal recepción", async () => {
  const { sql } = await baseVacia();
  await cargarDemo(sql, OPCIONES);
  const canales = await sql`
    SELECT DISTINCT estado, cancelada_desde AS canal FROM cita ORDER BY estado`;
  expect([...canales]).toEqual([
    { estado: "cancelada", canal: "recepcion" },
    { estado: "completada", canal: null },
    { estado: "no_asistida", canal: null },
    { estado: "reservada", canal: null },
  ]);
});

test("[H5-E2] [SC-007] [FR-025] dos cargas desde cero no tienen diferencias", async () => {
  const [una, otra] = await Promise.all([baseVacia(), baseVacia()]);
  await Promise.all([cargarDemo(una.sql, OPCIONES), cargarDemo(otra.sql, OPCIONES)]);
  expect(await foto(una.sql)).toEqual(await foto(otra.sql));
});

test("[FR-026] conserva la semilla, la fecha y la clave de la primera carga", async () => {
  const { sql } = await baseVacia();
  await cargarDemo(sql, OPCIONES);
  const antes = await foto(sql);

  const resumen = await cargarDemo(sql, {
    clave: "otra-clave-distinta-larga",
    fecha: "2027-06-01",
    semilla: "otra",
  });
  expect(resumen).toMatchObject({
    semilla: "eleva",
    fecha: FECHA,
    anadidos: { clinicas: 0, profesionales: 0, servicios: 0, pacientes: 0, citas: 0 },
    omitidas: 0,
  });
  expect(await foto(sql)).toEqual(antes);

  // La clave solo es obligatoria en la primera carga.
  await cargarDemo(sql, { clave: undefined, fecha: FECHA, semilla: "eleva" });
  expect(await foto(sql)).toEqual(antes);
});

test("[FR-026] repone solo lo que falta", async () => {
  const { sql } = await baseVacia();
  await cargarDemo(sql, OPCIONES);
  const antes = await foto(sql);
  const [paciente] = await sql<{ id: string }[]>`SELECT id FROM paciente ORDER BY id LIMIT 1`;
  if (!paciente) throw new Error("No hay pacientes.");
  const borradas = await sql`DELETE FROM cita WHERE paciente_id = ${paciente.id}`;
  await sql`DELETE FROM paciente WHERE id = ${paciente.id}`;

  const resumen = await cargarDemo(sql, OPCIONES);
  expect(resumen.anadidos).toMatchObject({ pacientes: 1, citas: borradas.count });
  expect(await foto(sql)).toEqual(antes);
});

test("[FR-026] un fallo a mitad de la carga no deja cambios parciales", async () => {
  const { sql } = await baseVacia();
  const vacia = await foto(sql);
  await sql.unsafe(`
    CREATE FUNCTION fallar() RETURNS trigger LANGUAGE plpgsql
      AS $$ BEGIN RAISE EXCEPTION 'fallo provocado'; END $$;
    CREATE TRIGGER fallar AFTER INSERT ON cita FOR EACH STATEMENT EXECUTE FUNCTION fallar();`);
  await expect(cargarDemo(sql, OPCIONES)).rejects.toThrow("fallo provocado");
  expect(await foto(sql)).toEqual(vacia);

  await sql`DROP TRIGGER fallar ON cita`;
  expect((await cargarDemo(sql, OPCIONES)).anadidos.clinicas).toBe(1);
});

test("[FR-026] sin una clave de 16 caracteres no se carga nada", async () => {
  const { sql } = await baseVacia();
  for (const clave of [undefined, "", "quince-letras-x"]) {
    await expect(cargarDemo(sql, { ...OPCIONES, clave })).rejects.toThrow("CLAVE_DEMO");
  }
  expect((await foto(sql)).clinica).toEqual([]);
});

test("[FR-026] [FR-019] no toca los datos de otra clínica ni comparte su clave", async () => {
  const { sql } = await baseVacia();
  const [clinica_id, profesional_id, servicio_id, paciente_id] = Array.from({ length: 4 }, () =>
    randomUUID(),
  ) as [string, string, string, string];
  const clave_huella = await huellaDeClave(CLAVE);
  await sql`INSERT INTO clinica ${sql({ id: clinica_id, nombre: "Otra", clave_huella })}`;
  await sql`
    INSERT INTO profesional ${sql({ id: profesional_id, clinica_id, nombre: "María", especialidad: "Fisioterapia" })}`;
  await sql`
    INSERT INTO servicio (id, clinica_id, nombre, especialidad, duracion_min, precio_centimos)
    VALUES (${servicio_id}, ${clinica_id}, 'Sesión', 'Fisioterapia', 45, 4000)`;
  await sql`
    INSERT INTO paciente ${sql({ id: paciente_id, clinica_id, nombre: "Ana", telefono: "1" })}`;
  await sql`
    INSERT INTO cita (clinica_id, profesional_id, servicio_id, paciente_id, inicio, fin)
    VALUES (${clinica_id}, ${profesional_id}, ${servicio_id}, ${paciente_id},
            ${instanteEnMadrid(FECHA, "10:00")}, ${instanteEnMadrid(FECHA, "10:45")})`;
  const antes = await foto(sql);

  await expect(cargarDemo(sql, OPCIONES)).rejects.toThrow("otra clínica");
  expect(await foto(sql)).toEqual(antes);

  await cargarDemo(sql, { ...OPCIONES, clave: "una-clave-solo-de-eleva" });
  await cargarDemo(sql, OPCIONES);
  const despues = await foto(sql);
  for (const tabla of TABLAS) {
    expect(despues[tabla]).toEqual(expect.arrayContaining(antes[tabla] ?? []));
  }
  expect(despues.clinica).toHaveLength(2);
});

test("[FR-026] dos primeras cargas a la vez dejan una sola demostración", async () => {
  const [una, otra] = await Promise.all([baseVacia(), baseVacia()]);
  await cargarDemo(una.sql, OPCIONES);
  const cargas = await Promise.all([
    cargarDemo(otra.sql, OPCIONES),
    cargarDemo(otra.sql, OPCIONES),
  ]);
  expect(cargas.map((c) => c.anadidos.clinicas).sort()).toEqual([0, 1]);
  expect(cargas.map((c) => c.omitidas)).toEqual([0, 0]);
  expect(await foto(otra.sql)).toEqual(await foto(una.sql));
});

describe("recepción trabaja con la demostración cargada", () => {
  // Antes de abrir: todas las citas del día de referencia están por llegar.
  const reloj = () => instanteEnMadrid(FECHA, "08:00");
  const demo = generarDemo("eleva", FECHA);
  const delDia = (profesionalId: string, fecha: string) =>
    demo.citas.filter(
      (c) => c.profesionalId === profesionalId && enMadrid(c.inicio).fecha === fecha,
    );
  const [maria, jorge] = demo.profesionales;
  if (!maria || !jorge) throw new Error("Faltan profesionales.");
  const sesion = demo.servicios.find((s) => s.nombre === "Sesión de fisioterapia");
  const [paciente] = demo.pacientes;
  if (!sesion || !paciente) throw new Error("Faltan datos.");

  let base: Awaited<ReturnType<typeof crearBaseTemporal>>;
  let contexto: { idAcceso: string; reloj: () => Date };

  beforeAll(async () => {
    base = await crearBaseTemporal();
    // En este archivo, la aplicación trabaja sobre la base temporal.
    vi.stubEnv("DATABASE_URL", base.url);
    await cargarDemo(base.sql, OPCIONES);
    contexto = { idAcceso: (await crearAcceso(demo.clinica.id, reloj)).idAcceso, reloj };
  });

  afterAll(async () => {
    await bd().end();
    await base.borrar();
    vi.unstubAllEnvs();
  });

  test("[H4-E3] la clave de la demostración abre Clínica Eleva", async () => {
    expect(await entrar(CLAVE, reloj)).toMatchObject({ ok: true });
  });

  test("[H5-E4] [RN1] conserva lo añadido y lo completado, y omite la cita que choca", async () => {
    const [cancelada, completada] = delDia(maria.id, FECHA);
    if (!cancelada || !completada) throw new Error("Faltan citas.");
    // Falta una cita de la demostración y recepción ocupa su hueco con otra.
    await base.sql`DELETE FROM cita WHERE id = ${cancelada.id}`;
    const anadida = await crearCita(contexto, {
      profesionalId: maria.id,
      servicioId: sesion.id,
      pacienteId: paciente.id,
      ...enMadrid(cancelada.inicio),
    });
    expect(anadida).toMatchObject({ ok: true });
    const despues = { ...contexto, reloj: () => completada.fin };
    expect(
      await cambiarEstadoCita(despues, { citaId: completada.id, estado: "completada" }),
    ).toMatchObject({ ok: true });
    const antes = await foto(base.sql);

    const resumen = await cargarDemo(base.sql, OPCIONES);
    expect(resumen).toMatchObject({ anadidos: { pacientes: 0, citas: 0 }, omitidas: 1 });
    expect(await foto(base.sql)).toEqual(antes);
    expect(await contarSolapes(base.sql)).toBe(0);
  });

  test("[RN1] [FR-026] reservar mientras se carga nunca produce un solape ni un error", async () => {
    const dias = [1, 2, 3, 6, 7, 8].map((n) => sumarDias(FECHA, n));
    for (const dia of dias) {
      const [objetivo] = delDia(jorge.id, dia);
      if (!objetivo) throw new Error(`Jorge no tiene citas el ${dia}.`);
      await base.sql`DELETE FROM cita WHERE id = ${objetivo.id}`;
      const reservar = () =>
        crearCita(contexto, {
          profesionalId: jorge.id,
          servicioId: sesion.id,
          pacienteId: paciente.id,
          ...enMadrid(objetivo.inicio),
        });
      const [r1, carga, r2, r3] = await Promise.all([
        reservar(),
        cargarDemo(base.sql, OPCIONES),
        reservar(),
        reservar(),
      ]);
      const reservas = [r1, r2, r3];
      const aceptadas = reservas.filter((r) => r.ok).length;
      expect(aceptadas + carga.anadidos.citas).toBe(1);
      for (const r of reservas) if (!r.ok) expect(r.motivo).toBe("hueco_ocupado");
    }
    expect(await contarSolapes(base.sql)).toBe(0);
  });
});

describe("comando npm run demo", () => {
  const ejecutar = (url: string, argumentos: string[], clave = CLAVE) =>
    new Promise<{ codigo: number; salida: string }>((resolver) => {
      const env = { ...process.env, DATABASE_URL: url, CLAVE_DEMO: clave };
      const hijo = execFile(
        process.execPath,
        ["scripts/demo.ts", ...argumentos],
        { env },
        (_error, stdout, stderr) =>
          resolver({ codigo: hijo.exitCode ?? -1, salida: stdout + stderr }),
      );
    });

  test("[FR-026] resume la carga sin mostrar la clave y avisa de lo que no se aplica", async () => {
    const { url, sql } = await baseVacia();
    const primera = await ejecutar(url, ["--fecha", FECHA]);
    expect(primera).toMatchObject({ codigo: 0 });
    expect(primera.salida).toContain("martes, 12 de enero de 2027");
    expect(primera.salida).toContain("eleva");
    expect(primera.salida).toContain("Pacientes: 40");
    expect(primera.salida).not.toContain(CLAVE);
    expect(primera.salida).not.toContain("no se aplica");
    const antes = await foto(sql);

    const segunda = await ejecutar(url, ["--fecha", "2027-02-01", "--semilla", "otra"]);
    expect(segunda).toMatchObject({ codigo: 0 });
    expect(segunda.salida).toContain("la fecha indicada no se aplica");
    expect(segunda.salida).toContain("la semilla indicada no se aplica");
    // Sin opciones no hay nada que avisar, aunque hoy sea otro día.
    expect((await ejecutar(url, [])).salida).not.toContain("no se aplica");
    expect(await foto(sql)).toEqual(antes);
  });

  test("[FR-026] rechaza opciones y claves no válidas con código 1 y sin cambios", async () => {
    const { url, sql } = await baseVacia();
    const intentos = await Promise.all(
      [
        ["--fecha", "2027-02-30"],
        ["--fecha", "12/01/2027"],
        ["--fecha"],
        ["--semilla", " "],
        ["--otra", "x"],
        ["suelto"],
      ].map((argumentos) => ejecutar(url, argumentos)),
    );
    for (const { codigo, salida } of intentos) {
      expect(codigo).toBe(1);
      expect(salida).toContain("No se ha podido cargar la demostración");
    }
    const corta = await ejecutar(url, [], "clave-corta");
    expect(corta).toMatchObject({ codigo: 1 });
    expect(corta.salida).toContain("CLAVE_DEMO");
    expect(corta.salida).not.toContain("clave-corta");
    expect((await foto(sql)).clinica).toEqual([]);
  });
});
