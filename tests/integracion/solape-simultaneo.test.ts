import { beforeAll, expect, test } from "vitest";
import { horasDeInicio } from "../../src/dominio/reglas-cita.ts";
import { instanteEnMadrid } from "../../src/dominio/tiempo.ts";
import { bd } from "../../src/servidor/bd.ts";
import { crearCita } from "../../src/servidor/citas.ts";
import { type ClinicaDePrueba, crearClinica } from "../utilidades/clinica.ts";

const SIMULTANEAS = 10;
const LIMITE_MS = 60_000;
const DIAS = ["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15"];
const SEMANA_SIGUIENTE = ["2027-01-18", "2027-01-19", "2027-01-20", "2027-01-21", "2027-01-22"];

const OCUPADO = {
  ok: false,
  motivo: "hueco_ocupado",
  mensaje: "María ya tiene una cita a esa hora. Elige otra hora.",
};

let clinica: ClinicaDePrueba;

beforeAll(async () => {
  clinica = await crearClinica(() => instanteEnMadrid("2027-01-08", "12:00"));
});

const reservar = (fecha: string, hora: string) =>
  crearCita(clinica.contexto, {
    profesionalId: clinica.maria.id,
    servicioId: clinica.fisioterapia.id,
    pacienteId: clinica.paciente.id,
    fecha,
    hora,
  });

/** Inicios separados 45 minutos, lo que dura el servicio: 14 huecos independientes al día. */
const huecos = (dias: string[]) =>
  dias.flatMap((fecha) =>
    horasDeInicio()
      .filter((_, i) => i % 3 === 0 && i <= 39)
      .map((hora) => ({ fecha, hora })),
  );

async function solapes(): Promise<number> {
  const [fila] = await bd()<{ total: number }[]>`
    SELECT count(*)::int AS total
    FROM cita una JOIN cita otra
      ON una.profesional_id = otra.profesional_id AND una.id < otra.id
      AND una.inicio < otra.fin AND otra.inicio < una.fin
    WHERE una.clinica_id = ${clinica.id}
      AND una.estado IN ('reservada', 'completada') AND otra.estado IN ('reservada', 'completada')`;
  return fila?.total ?? -1;
}

test(
  "[RN1] [H1-E5] [SC-001] en 100 rondas de 10 reservas simultáneas solo prospera una por ronda",
  async () => {
    const rondas = huecos([...DIAS, ...SEMANA_SIGUIENTE]).slice(0, 100);
    expect(rondas).toHaveLength(100);

    for (const { fecha, hora } of rondas) {
      // Cualquier otro error, como un interbloqueo, rechaza la promesa y hace fallar el test.
      const resultados = await Promise.all(
        Array.from({ length: SIMULTANEAS }, () => reservar(fecha, hora)),
      );
      expect(resultados.filter((r) => r.ok)).toHaveLength(1);
      expect(resultados.filter((r) => !r.ok)).toEqual(Array(SIMULTANEAS - 1).fill(OCUPADO));
    }

    const [fila] = await bd()`
      SELECT count(*)::int AS total FROM cita WHERE clinica_id = ${clinica.id}`;
    expect(fila).toEqual({ total: 100 });
    expect(await solapes()).toBe(0);
  },
  LIMITE_MS,
);

test(
  "[RN1] [SC-002] reservas simultáneas que se pisan solo en parte nunca dejan un solape",
  async () => {
    for (const fecha of ["2027-02-01", "2027-02-02", "2027-02-03", "2027-02-04", "2027-02-05"]) {
      // Las tres horas se pisan entre sí dos a dos: solo cabe una cita.
      const juntas = await Promise.all(
        Array.from({ length: SIMULTANEAS }, (_, i) =>
          reservar(fecha, ["09:00", "09:15", "09:30"][i % 3] as string),
        ),
      );
      expect(juntas.filter((r) => r.ok)).toHaveLength(1);
      expect(juntas.filter((r) => !r.ok)).toEqual(Array(SIMULTANEAS - 1).fill(OCUPADO));

      // En cadena, cada una pisa a sus vecinas: pueden prosperar varias, pero ninguna se solapa.
      const cadena = await Promise.all(
        horasDeInicio()
          .slice(8, 8 + SIMULTANEAS)
          .map((hora) => reservar(fecha, hora)),
      );
      expect(cadena.some((r) => r.ok)).toBe(true);
      for (const r of cadena) if (!r.ok) expect(r).toEqual(OCUPADO);
      expect(await solapes()).toBe(0);
    }
  },
  LIMITE_MS,
);
