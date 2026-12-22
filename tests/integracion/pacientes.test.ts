import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, test } from "vitest";
import { bd } from "../../src/servidor/bd.ts";
import { buscarPacientes, crearPaciente } from "../../src/servidor/pacientes.ts";
import { type ClinicaDePrueba, crearClinica } from "../utilidades/clinica.ts";

let clinica: ClinicaDePrueba;

beforeEach(async () => {
  clinica = await crearClinica();
});

async function ficha(nombre: string, telefono: string, clinicaId = clinica.id) {
  const id = randomUUID();
  await bd()`INSERT INTO paciente ${bd()({ id, clinica_id: clinicaId, nombre, telefono })}`;
  return { id, nombre, telefono };
}

async function nombres(texto: string): Promise<string[]> {
  const resultado = await buscarPacientes(clinica.contexto, texto);
  if (!resultado.ok) throw new Error(resultado.mensaje);
  return resultado.pacientes.map((p) => p.nombre);
}

describe("[FR-005] búsqueda", () => {
  test("[FR-005] por parte del nombre, sin distinguir mayúsculas ni tildes", async () => {
    await ficha("Begoña Ibáñez", "611 222 333");
    for (const texto of ["Álvaro", "alvaro", "NUNEZ", "núñez", "varo nu", "  alvaro  "]) {
      expect(await nombres(texto), texto).toEqual(["Álvaro Núñez"]);
    }
    // La misma palabra escrita con la tilde como carácter aparte.
    expect(await nombres("Álvaro".normalize("NFD"))).toEqual(["Álvaro Núñez"]);
    expect(await nombres("ez")).toEqual(["Álvaro Núñez", "Begoña Ibáñez"]);
  });

  test("[FR-005] por parte del teléfono, sin tener en cuenta espacios ni signos", async () => {
    await ficha("Begoña Ibáñez", "+34 611-222-333");
    for (const texto of ["611222333", "611 222", "611-22", "+34 611", "(611) 222.333", "2333"]) {
      expect(await nombres(texto), texto).toEqual(["Begoña Ibáñez"]);
    }
  });

  test("[FR-005] un número dentro de un nombre no busca por teléfono", async () => {
    expect(await nombres("Carlos 6")).toEqual([]);
  });

  test("[FR-005] los signos especiales no actúan como comodines", async () => {
    for (const texto of ["%", "_", "\\", "Á%o"]) expect(await nombres(texto), texto).toEqual([]);
  });

  test("[FR-005] sin texto no devuelve fichas", async () => {
    for (const texto of ["", "   "]) {
      expect(await buscarPacientes(clinica.contexto, texto)).toEqual({
        ok: true,
        pacientes: [],
        hayMas: false,
      });
    }
  });

  test("[FR-005] distingue por teléfono a quienes comparten nombre y no devuelve más datos", async () => {
    const otra = await ficha("Álvaro Núñez", "600 000 002");
    const { id, nombre, telefono } = clinica.paciente;
    const resultado = await buscarPacientes(clinica.contexto, "alvaro");
    if (!resultado.ok) throw new Error(resultado.mensaje);
    expect(resultado.pacientes).toHaveLength(2);
    expect(resultado.pacientes).toEqual(expect.arrayContaining([{ id, nombre, telefono }, otra]));
  });

  test("[FR-005] devuelve 20 fichas como máximo e indica si hay más", async () => {
    const numero = (i: number) => String(i).padStart(2, "0");
    for (let i = 1; i <= 20; i++) await ficha(`Prueba ${numero(i)}`, `622 000 0${numero(i)}`);
    const esperados = Array.from({ length: 20 }, (_, i) => `Prueba ${numero(i + 1)}`);

    expect(await nombres("prueba")).toEqual(esperados);
    expect(await buscarPacientes(clinica.contexto, "prueba")).toMatchObject({ hayMas: false });

    await ficha("Prueba 21", "622 000 021");
    expect(await nombres("prueba")).toEqual(esperados);
    expect(await buscarPacientes(clinica.contexto, "prueba")).toMatchObject({ hayMas: true });
  });
});

describe("[FR-006] ficha nueva", () => {
  test("[FR-006] guarda nombre, teléfono y email sin espacios sobrantes", async () => {
    const resultado = await crearPaciente(clinica.contexto, {
      nombre: "  Carmen Díaz ",
      telefono: " 633 444 555 ",
      email: " carmen@example.com ",
    });
    expect(resultado).toEqual({
      ok: true,
      paciente: {
        id: expect.any(String),
        nombre: "Carmen Díaz",
        telefono: "633 444 555",
        email: "carmen@example.com",
      },
    });
    expect(await nombres("carmen")).toEqual(["Carmen Díaz"]);
  });

  test("[FR-006] el email es opcional y vacío se guarda como nulo", async () => {
    for (const email of [undefined, "", "   "]) {
      expect(
        await crearPaciente(clinica.contexto, { nombre: "Carmen", telefono: "633", email }),
      ).toMatchObject({ ok: true, paciente: { email: null } });
    }
  });

  test("[FR-006] varias fichas pueden compartir teléfono", async () => {
    const { telefono } = clinica.paciente;
    expect(
      await crearPaciente(clinica.contexto, { nombre: "Hija de Álvaro", telefono }),
    ).toMatchObject({ ok: true });
  });

  test.each([
    ["nombre", { nombre: "  " }, "Escribe el nombre del paciente."],
    ["telefono", { telefono: " " }, "Escribe el teléfono del paciente."],
    ["email", { email: "carmen" }, "Revisa el email del paciente o déjalo vacío."],
    ["email", { email: "carmen@example" }, "Revisa el email del paciente o déjalo vacío."],
    ["email", { email: "car men@example.com" }, "Revisa el email del paciente o déjalo vacío."],
  ])("[FR-006] rechaza un dato no válido: %s", async (campo, cambios, mensaje) => {
    const datos = { nombre: "Carmen", telefono: "633", email: "", ...cambios };
    expect(await crearPaciente(clinica.contexto, datos)).toEqual({
      ok: false,
      motivo: "datos_no_validos",
      mensaje,
      campo,
    });
    expect(await nombres("carmen")).toEqual([]);
  });
});

test("[FR-019] cada clínica encuentra y crea solo sus fichas", async () => {
  const otra = await crearClinica();
  await crearPaciente(otra.contexto, { nombre: "Solo de la otra", telefono: "699 999 999" });
  expect(await nombres("solo de la otra")).toEqual([]);
  expect(await nombres("699")).toEqual([]);
  expect(await buscarPacientes(otra.contexto, "699")).toMatchObject({
    pacientes: [{ nombre: "Solo de la otra" }],
  });
});

test("[FR-018] sin acceso vigente no se buscan ni se crean fichas", async () => {
  const sinAcceso = { idAcceso: undefined, reloj: () => new Date() };
  const rechazo = { ok: false, motivo: "acceso_caducado" };
  expect(await buscarPacientes(sinAcceso, "alvaro")).toMatchObject(rechazo);
  expect(await crearPaciente(sinAcceso, { nombre: "Carmen", telefono: "633" })).toMatchObject(
    rechazo,
  );
});
