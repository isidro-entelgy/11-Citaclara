import { createHash } from "node:crypto";
import { calcularFin, estaCerrada, horasDeInicio, INTERVALO } from "../dominio/reglas-cita.ts";
import { instanteEnMadrid, sumarDias } from "../dominio/tiempo.ts";
import type { Cita, EstadoCita, Paciente, Profesional, Servicio } from "../dominio/tipos.ts";
import { APELLIDOS, CLINICA, NOMBRES, PROFESIONALES, SERVICIOS } from "./catalogo.ts";

/** FR-023: las 8 semanas anteriores a la fecha de referencia, que no se incluye. */
export const DIAS_PASADOS = 8 * 7;
/** FR-024: las 2 semanas que empiezan en la fecha de referencia. */
const DIAS_FUTUROS = 2 * 7;
const CITAS_PASADAS = [4, 8] as const;
const CITAS_FUTURAS = [3, 6] as const;
const PARTE_NO_ASISTIDAS = 0.1;
const PARTE_CANCELADAS = 0.08;
/** Todos los días queda un hueco de 60 minutos. En el más cargado (8 citas de 60) sobran 180. */
const HUECO_LIBRE = 60 / INTERVALO;

export type Demo = {
  clinica: { id: string; nombre: string };
  profesionales: Profesional[];
  servicios: Servicio[];
  pacientes: Paciente[];
  citas: Cita[];
};

function huella(...partes: (string | number)[]): Buffer {
  return createHash("sha256").update(JSON.stringify(partes)).digest();
}

/** Identificador estable: los mismos datos dan siempre el mismo UUID (versión 8). */
function identificador(...partes: (string | number)[]): string {
  const bytes = huella(...partes).subarray(0, 16);
  bytes.writeUInt8((bytes.readUInt8(6) & 0x0f) | 0x80, 6);
  bytes.writeUInt8((bytes.readUInt8(8) & 0x3f) | 0x80, 8);
  return bytes.toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-");
}

/** No depende de la semilla ni de la fecha: así se reconoce una demostración ya cargada. */
export const ID_CLINICA = identificador("clinica", CLINICA);

/** Generador mulberry32: enteros entre `min` y `max`, ambos incluidos. */
function crearAzar(semilla: number) {
  let estado = semilla;
  return (min: number, max: number): number => {
    estado = (estado + 0x6d2b79f5) | 0;
    let t = Math.imul(estado ^ (estado >>> 15), estado | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const fraccion = ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
    return min + Math.floor(fraccion * (max - min + 1));
  };
}

type Azar = ReturnType<typeof crearAzar>;

function barajar<T>(elementos: readonly T[], azar: Azar): T[] {
  const resto = [...elementos];
  const barajados: T[] = [];
  while (resto.length > 0) barajados.push(...resto.splice(azar(0, resto.length - 1), 1));
  return barajados;
}

const sinTildes = (texto: string) => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Reparte al azar los cuartos de hora libres antes, entre y después de las citas. */
function repartirLibres(libres: number, citas: number, azar: Azar): number[] {
  const tramos = Array<number>(citas + 1).fill(0);
  const sumar = (cuartos: number) => {
    const i = azar(0, citas);
    tramos[i] = (tramos[i] ?? 0) + cuartos;
  };
  sumar(HUECO_LIBRE);
  for (let i = HUECO_LIBRE; i < libres; i++) sumar(1);
  return tramos;
}

/** Cupos exactos de estados, barajados: los porcentajes de FR-023 no dependen de la suerte (D8). */
function repartirEstados(total: number, azar: Azar): EstadoCita[] {
  const noAsistidas = Math.round(total * PARTE_NO_ASISTIDAS);
  const canceladas = Math.round(total * PARTE_CANCELADAS);
  const estados = Array.from({ length: total }, (_, i): EstadoCita => {
    if (i < noAsistidas) return "no_asistida";
    return i < noAsistidas + canceladas ? "cancelada" : "completada";
  });
  return barajar(estados, azar);
}

/**
 * Historia completa de Clínica Eleva. Es una función pura: `semilla` y `fecha` (AAAA-MM-DD)
 * determinan todos los datos, incluidos los identificadores (FR-025).
 */
export function generarDemo(semilla: string, fecha: string): Demo {
  const azar = crearAzar(huella(semilla, fecha).readUInt32LE());
  const id = (...partes: (string | number)[]) => identificador(semilla, fecha, ...partes);

  const profesionales = PROFESIONALES.map((p) => ({ id: id("profesional", p.nombre), ...p }));
  const servicios = SERVICIOS.map((s) => ({ id: id("servicio", s.nombre), ...s }));

  const primeros = barajar(APELLIDOS, azar);
  const segundos = barajar(APELLIDOS, azar);
  const pacientes = NOMBRES.map((nombre, i): Paciente => {
    const apellido = primeros[i] ?? "";
    return {
      id: id("paciente", i),
      nombre: `${nombre} ${apellido} ${segundos[i] ?? ""}`,
      telefono: `600 000 ${String(i + 1).padStart(3, "0")}`,
      email: `${sinTildes(nombre)}.${sinTildes(apellido)}@example.com`,
    };
  });

  const horas = horasDeInicio();
  const conHistoria = new Set<string>();

  /** La primera cita de un paciente en una especialidad puede ser su primera visita. */
  const elegirServicio = (especialidad: string, paciente: Paciente) => {
    const clave = `${especialidad} ${paciente.id}`;
    const primeraVisita = !conHistoria.has(clave) && azar(0, 1) === 1;
    conHistoria.add(clave);
    const servicio = servicios.find(
      (s) => s.especialidad === especialidad && s.primeraVisita === primeraVisita,
    );
    if (!servicio) throw new Error(`No hay servicios de ${especialidad}.`);
    return servicio;
  };

  const citasDelDia = (dia: string, [min, max]: readonly [number, number]): Cita[] => {
    // Cada paciente tiene como mucho una cita al día: hay 40 y se necesitan 24 como máximo.
    const disponibles = barajar(pacientes, azar);
    return profesionales.flatMap((profesional) => {
      const elegidas = disponibles.splice(0, azar(min, max)).map((paciente) => ({
        paciente,
        servicio: elegirServicio(profesional.especialidad, paciente),
      }));
      const ocupados = elegidas.reduce((n, e) => n + e.servicio.duracionMin / INTERVALO, 0);
      const libres = repartirLibres(horas.length - ocupados, elegidas.length, azar);

      let cuarto = 0;
      return elegidas.map(({ paciente, servicio }, i): Cita => {
        cuarto += libres[i] ?? 0;
        const hora = horas[cuarto];
        if (!hora) throw new Error(`Las citas del ${dia} no caben en el horario.`);
        cuarto += servicio.duracionMin / INTERVALO;
        const inicio = instanteEnMadrid(dia, hora);
        return {
          id: id("cita", dia, profesional.nombre, i),
          profesionalId: profesional.id,
          servicioId: servicio.id,
          pacienteId: paciente.id,
          inicio,
          fin: calcularFin(inicio, servicio),
          estado: "reservada",
        };
      });
    });
  };

  const citasEntre = (desde: number, dias: number, cuantas: readonly [number, number]) =>
    Array.from({ length: dias }, (_, i) => sumarDias(fecha, desde + i))
      .filter((dia) => !estaCerrada(dia))
      .flatMap((dia) => citasDelDia(dia, cuantas));

  const pasadas = citasEntre(-DIAS_PASADOS, DIAS_PASADOS, CITAS_PASADAS);
  const futuras = citasEntre(0, DIAS_FUTUROS, CITAS_FUTURAS);
  const estados = repartirEstados(pasadas.length, azar);

  return {
    clinica: { id: ID_CLINICA, nombre: CLINICA },
    profesionales,
    servicios: servicios.map(({ primeraVisita: _, ...servicio }) => servicio),
    pacientes,
    citas: [
      ...pasadas.map((cita, i) => ({ ...cita, estado: estados[i] ?? "completada" })),
      ...futuras,
    ],
  };
}
