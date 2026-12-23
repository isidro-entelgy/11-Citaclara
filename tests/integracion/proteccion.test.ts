import { beforeEach, describe, expect, test } from "vitest";
import { instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import type { Resultado } from "../../src/dominio/tipos.ts";
import { type Contexto, crearAcceso, salir } from "../../src/servidor/acceso.ts";
import * as agenda from "../../src/servidor/agenda.ts";
import { bd } from "../../src/servidor/bd.ts";
import * as catalogo from "../../src/servidor/catalogo.ts";
import * as citas from "../../src/servidor/citas.ts";
import * as pacientes from "../../src/servidor/pacientes.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const MARTES = "2027-01-12";
const a = (hora: string) => instanteEnMadrid(MARTES, hora);
const alAbrir = () => a("08:00");
const TABLAS = ["profesional", "servicio", "paciente", "cita"];

let clinica: ClinicaDePrueba;
let citaId: string;

beforeEach(async () => {
  clinica = await crearClinica(alAbrir);
  citaId = await insertarCita(clinica, a("10:00"), a("10:45"));
});

/** Todas las operaciones con datos de una clínica, con entradas válidas para `clinica`. */
const OPERACIONES: Record<string, (contexto: Contexto) => Promise<Resultado<object>>> = {
  obtenerAgenda: (c) => agenda.obtenerAgenda(c, clinica.maria.id, MARTES),
  obtenerCatalogo: (c) => catalogo.obtenerCatalogo(c),
  buscarPacientes: (c) => pacientes.buscarPacientes(c, "alvaro"),
  crearPaciente: (c) => pacientes.crearPaciente(c, { nombre: "Eva", telefono: "600 000 002" }),
  crearCita: (c) =>
    citas.crearCita(c, {
      profesionalId: clinica.maria.id,
      servicioId: clinica.fisioterapia.id,
      pacienteId: clinica.paciente.id,
      fecha: MARTES,
      hora: "12:00",
    }),
  cambiarEstadoCita: (c) => citas.cambiarEstadoCita(c, { citaId, estado: "cancelada" }),
};

async function foto(clinicaId: string) {
  const tablas: Record<string, unknown[]> = {};
  for (const tabla of TABLAS) {
    tablas[tabla] = [
      ...(await bd()`SELECT * FROM ${bd()(tabla)} WHERE clinica_id = ${clinicaId} ORDER BY id`),
    ];
  }
  return tablas;
}

test("[SC-008] estas pruebas abarcan todas las operaciones del servidor", () => {
  const existentes = Object.keys({ ...agenda, ...catalogo, ...citas, ...pacientes });
  expect(Object.keys(OPERACIONES).sort()).toEqual(existentes.sort());
});

describe("[SC-008] [FR-018] ninguna operación funciona", () => {
  test.each<[string, () => Promise<Contexto>]>([
    ["sin acceso", async () => ({ idAcceso: undefined, reloj: alAbrir })],
    ["con un acceso inventado", async () => ({ idAcceso: "inventado", reloj: alAbrir })],
    [
      "a las 12 horas justas de entrar",
      async () => ({ ...clinica.contexto, reloj: () => a("20:00") }),
    ],
    [
      "tras salir",
      async () => {
        const { idAcceso } = await crearAcceso(clinica.id, alAbrir);
        await salir({ idAcceso, reloj: alAbrir });
        return { idAcceso, reloj: alAbrir };
      },
    ],
  ])("[SC-008] %s", async (_, crearContexto) => {
    const contexto = await crearContexto();
    const antes = await foto(clinica.id);
    for (const [nombre, operar] of Object.entries(OPERACIONES)) {
      // La respuesta completa: el rechazo no lleva ningún dato añadido.
      expect(await operar(contexto), nombre).toEqual({
        ok: false,
        motivo: "acceso_caducado",
        mensaje: "Tu acceso ha terminado. Introduce de nuevo la clave de la clínica.",
      });
    }
    expect(await foto(clinica.id)).toEqual(antes);
  });

  test("[SC-008] con un acceso vigente, en cambio, funcionan todas", async () => {
    for (const [nombre, operar] of Object.entries(OPERACIONES)) {
      expect(await operar(clinica.contexto), nombre).toMatchObject({ ok: true });
    }
  });
});

test("[FR-019] desde otra clínica no se ve ni se cambia ningún dato", async () => {
  const otra = await crearClinica(alAbrir);
  await bd()`UPDATE paciente SET nombre = 'Zoraida Peláez' WHERE id = ${clinica.paciente.id}`;
  const antes = await foto(clinica.id);

  for (const nombre of ["obtenerAgenda", "crearCita", "cambiarEstadoCita"]) {
    expect(await OPERACIONES[nombre]?.(otra.contexto), nombre).toEqual({
      ok: false,
      motivo: "no_encontrado",
      mensaje: "Ese dato ya no está disponible. Vuelve a elegirlo.",
    });
  }
  expect(await pacientes.buscarPacientes(otra.contexto, "zoraida")).toMatchObject({
    pacientes: [],
  });
  const suyo = await catalogo.obtenerCatalogo(otra.contexto);
  if (!suyo.ok) throw new Error(suyo.mensaje);
  expect(suyo.profesionales.map((p) => p.id).sort()).toEqual(
    [otra.maria.id, otra.jorge.id, otra.lucia.id].sort(),
  );
  expect(suyo.servicios.map((s) => s.id).sort()).toEqual(
    [otra.fisioterapia.id, otra.nutricion.id].sort(),
  );
  // Una ficha creada desde la otra clínica se queda en la suya.
  expect(await OPERACIONES.crearPaciente?.(otra.contexto)).toMatchObject({ ok: true });

  expect(await foto(clinica.id)).toEqual(antes);
});
