import { randomUUID } from "node:crypto";
import { beforeEach, expect, test } from "vitest";
import { instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import type { CanalCancelacion, EstadoCita } from "../../src/dominio/tipos.ts";
import { obtenerAgenda } from "../../src/servidor/agenda.ts";
import { bd } from "../../src/servidor/bd.ts";
import { cambiarEstadoCita, crearCita } from "../../src/servidor/citas.ts";
import { type ClinicaDePrueba, crearClinica, insertarCita } from "../utilidades/clinica.ts";

const MARTES = "2027-01-12";
const RONDAS = 15;
const a = (hora: string) => instanteEnMadrid(MARTES, hora);

let clinica: ClinicaDePrueba;

beforeEach(async () => {
  clinica = await crearClinica(() => a("08:00"));
});

const ponerReloj = (hora: string) => {
  clinica.contexto.reloj = () => a(hora);
};
const cambiar = (citaId: string, estado: string) =>
  cambiarEstadoCita(clinica.contexto, { citaId, estado });
const reservar = (hora: string) =>
  crearCita(clinica.contexto, {
    profesionalId: clinica.maria.id,
    servicioId: clinica.fisioterapia.id,
    pacienteId: clinica.paciente.id,
    fecha: MARTES,
    hora,
  });

async function estadoDe(id: string): Promise<EstadoCita | undefined> {
  const [fila] = await bd()<{ estado: EstadoCita }[]>`SELECT estado FROM cita WHERE id = ${id}`;
  return fila?.estado;
}

async function canalDe(id: string): Promise<CanalCancelacion | null | undefined> {
  const [fila] = await bd()<{ canal: CanalCancelacion | null }[]>`
    SELECT cancelada_desde AS canal FROM cita WHERE id = ${id}`;
  return fila?.canal;
}

async function huecos() {
  const resultado = await obtenerAgenda(clinica.contexto, clinica.maria.id, MARTES);
  if (!resultado.ok) throw new Error(resultado.mensaje);
  return resultado.agenda.huecos.map((h) => [h.inicio, h.fin]);
}

const OCUPADO = [
  [a("09:00"), a("10:00")],
  [a("10:45"), a("20:00")],
];
const LIBRE = [[a("09:00"), a("20:00")]];
const YA_NO_RESERVADA = {
  ok: false,
  motivo: "ya_no_reservada",
  mensaje: "Esta cita ya no está reservada y no se puede cambiar.",
};

test("[H3-E1] [RN4] completada, su intervalo sigue ocupado", async () => {
  const id = await insertarCita(clinica, a("10:00"), a("10:45"));
  ponerReloj("10:00");
  expect(await cambiar(id, "completada")).toEqual({
    ok: true,
    cita: {
      id,
      profesionalId: clinica.maria.id,
      servicioId: clinica.fisioterapia.id,
      pacienteId: clinica.paciente.id,
      inicio: a("10:00"),
      fin: a("10:45"),
      estado: "completada",
    },
  });
  expect(await estadoDe(id)).toBe("completada");
  expect(await huecos()).toEqual(OCUPADO);
});

test("[H3-E2] [FR-015] cancelada antes de empezar, su intervalo vuelve a estar libre", async () => {
  const id = await insertarCita(clinica, a("10:00"), a("10:45"));
  expect(await cambiar(id, "cancelada")).toMatchObject({ ok: true });
  expect(await huecos()).toEqual(LIBRE);
  expect(await reservar("10:00")).toMatchObject({ ok: true });
});

test("[H3-E7] [RN9] [FR-015] al cancelar queda el canal recepción, que no se puede elegir", async () => {
  const id = await insertarCita(clinica, a("10:00"), a("10:45"));
  const datos = { citaId: id, estado: "cancelada", canceladaDesde: "portal" };
  expect(await cambiarEstadoCita(clinica.contexto, datos)).toMatchObject({ ok: true });
  expect(await canalDe(id)).toBe("recepcion");
});

test.each(["completada", "no_asistida"])(
  "[H3-E8] [RN9] una cita %s no tiene canal de cancelación",
  async (estado) => {
    const id = await insertarCita(clinica, a("10:00"), a("10:45"));
    ponerReloj("10:20");
    expect(await cambiar(id, estado)).toMatchObject({ ok: true });
    expect(await canalDe(id)).toBeNull();
  },
);

test.each(["portal", "email"] as const)(
  "[RN9] [RN4] cancelar en recepción una cita ya cancelada por %s no cambia su canal",
  async (canceladaDesde) => {
    const id = await insertarCita(clinica, a("10:00"), a("10:45"), {
      estado: "cancelada",
      canceladaDesde,
    });
    expect(await cambiar(id, "cancelada")).toEqual(YA_NO_RESERVADA);
    expect(await canalDe(id)).toBe(canceladaDesde);
  },
);

test("[H3-E3] [RN5] no asistida, deja de ocupar tiempo", async () => {
  const id = await insertarCita(clinica, a("10:00"), a("10:45"));
  ponerReloj("10:20");
  expect(await cambiar(id, "no_asistida")).toMatchObject({ ok: true });
  expect(await estadoDe(id)).toBe("no_asistida");
  expect(await huecos()).toEqual(LIBRE);
});

test("[H3-E4] [FR-016] antes de empezar no se puede completar ni marcar como no asistida", async () => {
  const id = await insertarCita(clinica, a("10:00"), a("10:45"));
  ponerReloj("09:59");
  for (const estado of ["completada", "no_asistida"]) {
    expect(await cambiar(id, estado)).toMatchObject({ ok: false, motivo: "aun_no_empezada" });
  }
  expect(await estadoDe(id)).toBe("reservada");
});

test("[H3-E5] [RN4] [FR-017] una cita cerrada no cambia nunca más", async () => {
  ponerReloj("18:00");
  const horas = ["10:00", "11:00", "12:00"];
  for (const [i, final] of (["completada", "cancelada", "no_asistida"] as const).entries()) {
    const hora = horas[i] as string;
    const fin = new Date(a(hora).getTime() + 45 * 60_000);
    const id = await insertarCita(clinica, a(hora), fin, { estado: final });
    for (const nuevo of ["completada", "cancelada", "no_asistida"]) {
      expect(await cambiar(id, nuevo)).toEqual(YA_NO_RESERVADA);
    }
    expect(await estadoDe(id)).toBe(final);
  }
});

test("[RN5] cancelar nunca produce «no asistida», tampoco a última hora o ya empezada", async () => {
  for (const [hora, ahora] of [
    ["10:00", "09:59"],
    ["11:00", "11:30"],
  ] as const) {
    const id = await insertarCita(clinica, a(hora), new Date(a(hora).getTime() + 45 * 60_000));
    ponerReloj(ahora);
    expect(await cambiar(id, "cancelada")).toMatchObject({ ok: true });
    expect(await estadoDe(id)).toBe("cancelada");
  }
});

test("[RN5] una cita terminada sigue reservada hasta que alguien la marca", async () => {
  const id = await insertarCita(clinica, a("10:00"), a("10:45"));
  ponerReloj("19:00");
  expect(await huecos()).toEqual(OCUPADO);
  expect(await estadoDe(id)).toBe("reservada");
  expect(await cambiar(id, "completada")).toMatchObject({ ok: true });
});

test("[RN4] [RN9] de varios cambios simultáneos solo se aplica uno", async () => {
  ponerReloj("18:00");
  for (let i = 0; i < RONDAS; i++) {
    const id = await insertarCita(clinica, a("10:00"), a("10:45"), {
      profesionalId: i % 2 ? clinica.maria.id : clinica.jorge.id,
    });
    const estados = ["completada", "cancelada", "no_asistida", "cancelada"];
    const resultados = await Promise.all(estados.map((estado) => cambiar(id, estado)));

    const aplicados = resultados.flatMap((r) => (r.ok ? [r.cita.estado] : []));
    expect(aplicados).toHaveLength(1);
    expect(resultados.filter((r) => !r.ok)).toEqual(Array(3).fill(YA_NO_RESERVADA));
    expect(await estadoDe(id)).toBe(aplicados[0]);
    expect(await canalDe(id)).toBe(aplicados[0] === "cancelada" ? "recepcion" : null);
    await bd()`DELETE FROM cita WHERE id = ${id}`;
  }
});

test("[RN1] reservar mientras se cancela nunca deja dos citas en el hueco", async () => {
  for (let i = 0; i < RONDAS; i++) {
    const id = await insertarCita(clinica, a("10:00"), a("10:45"));
    const [cancelada, ...reservas] = await Promise.all([
      cambiar(id, "cancelada"),
      reservar("10:00"),
      reservar("10:15"),
      reservar("09:45"),
    ]);
    expect(cancelada).toMatchObject({ ok: true });
    // Cada reserva prospera solo si llegó después de liberarse el hueco, y como mucho una.
    const hechas = reservas.filter((r) => r.ok);
    expect(hechas.length).toBeLessThanOrEqual(1);
    for (const r of reservas) if (!r.ok) expect(r.motivo).toBe("hueco_ocupado");

    const [fila] = await bd()`
      SELECT count(*)::int AS total FROM cita
      WHERE clinica_id = ${clinica.id} AND estado = 'reservada'`;
    expect(fila).toEqual({ total: hechas.length });
    await bd()`DELETE FROM cita WHERE clinica_id = ${clinica.id}`;
  }
});

test("[RN1] reservar mientras se completa siempre encuentra el hueco ocupado", async () => {
  ponerReloj("10:00");
  for (let i = 0; i < RONDAS; i++) {
    const id = await insertarCita(clinica, a("10:00"), a("10:45"));
    const [completada, ...reservas] = await Promise.all([
      cambiar(id, "completada"),
      reservar("10:00"),
      reservar("10:30"),
    ]);
    expect(completada).toMatchObject({ ok: true });
    for (const r of reservas) expect(r).toMatchObject({ ok: false, motivo: "hueco_ocupado" });
    await bd()`DELETE FROM cita WHERE id = ${id}`;
  }
});

test("[FR-019] no se puede cambiar una cita de otra clínica ni una que no existe", async () => {
  const otra = await crearClinica(clinica.contexto.reloj);
  const ajena = await insertarCita(otra, a("10:00"), a("10:45"));
  for (const id of [ajena, randomUUID(), "no-es-un-identificador", ""]) {
    expect(await cambiar(id, "cancelada")).toMatchObject({ ok: false, motivo: "no_encontrado" });
  }
  expect(await estadoDe(ajena)).toBe("reservada");
});

test("[RN4] un estado que no es final no se acepta", async () => {
  const id = await insertarCita(clinica, a("10:00"), a("10:45"));
  for (const estado of ["reservada", "pendiente", ""]) {
    expect(await cambiar(id, estado)).toMatchObject({ ok: false, motivo: "no_encontrado" });
  }
  expect(await estadoDe(id)).toBe("reservada");
});

test("[FR-018] sin acceso vigente no se cambia nada", async () => {
  const id = await insertarCita(clinica, a("10:00"), a("10:45"));
  ponerReloj("20:00");
  expect(await cambiar(id, "cancelada")).toMatchObject({ ok: false, motivo: "acceso_caducado" });
  expect(await estadoDe(id)).toBe("reservada");
});
