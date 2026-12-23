import { parseArgs } from "node:util";
import postgres from "postgres";
import { cargarDemo, type ResumenDeCarga } from "../src/demo/cargar.ts";
import { formatearFecha } from "../src/dominio/formato.ts";
import { enMadrid, esFechaValida } from "../src/dominio/tiempo.ts";

const USO = "npm run demo -- [--fecha AAAA-MM-DD] [--semilla TEXTO]";
const PORCENTAJE = new Intl.NumberFormat("es-ES", { style: "percent", maximumFractionDigits: 1 });

type Opciones = { fecha?: string | undefined; semilla?: string | undefined };

function leerOpciones(): Opciones {
  let opciones: Opciones;
  try {
    opciones = parseArgs({
      options: { fecha: { type: "string" }, semilla: { type: "string" } },
    }).values;
  } catch {
    throw new Error(`las opciones no son válidas. Uso: ${USO}`);
  }
  if (opciones.fecha !== undefined && !esFechaValida(opciones.fecha)) {
    throw new Error("la fecha debe existir y tener el formato AAAA-MM-DD.");
  }
  if (opciones.semilla !== undefined && !opciones.semilla.trim()) {
    throw new Error("la semilla no puede estar vacía.");
  }
  return opciones;
}

function mostrar({ semilla, fecha, anadidos, omitidas, pasado }: ResumenDeCarga, pedido: Opciones) {
  if (pedido.fecha !== undefined && pedido.fecha !== fecha) {
    console.log("Aviso: la fecha indicada no se aplica; se conserva la de la primera carga.");
  }
  if (pedido.semilla !== undefined && pedido.semilla !== semilla) {
    console.log("Aviso: la semilla indicada no se aplica; se conserva la de la primera carga.");
  }
  const total = Object.values(pasado).reduce((suma, n) => suma + n, 0);
  const parte = (n: number) => `${n} (${PORCENTAJE.format(total > 0 ? n / total : 0)})`;
  console.log(`Clínica Eleva
  Fecha de referencia: ${formatearFecha(fecha)}
  Semilla: ${semilla}
Añadido
  Clínicas: ${anadidos.clinicas}
  Profesionales: ${anadidos.profesionales}
  Servicios: ${anadidos.servicios}
  Pacientes: ${anadidos.pacientes}
  Citas: ${anadidos.citas}
Citas omitidas por coincidir con otra: ${omitidas}
Citas de las 8 semanas anteriores: ${total}
  Completadas: ${parte(pasado.completada)}
  No asistidas: ${parte(pasado.no_asistida)}
  Canceladas: ${parte(pasado.cancelada)}`);
  if (pasado.reservada > 0) console.log(`  Reservadas: ${parte(pasado.reservada)}`);
}

try {
  const opciones = leerOpciones();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("falta DATABASE_URL. Copia .env.example como .env.local.");
  const sql = postgres(url, { max: 1 });
  try {
    const resumen = await cargarDemo(sql, {
      clave: process.env.CLAVE_DEMO,
      fecha: opciones.fecha ?? enMadrid(new Date()).fecha,
      semilla: opciones.semilla ?? "eleva",
    });
    mostrar(resumen, opciones);
  } finally {
    await sql.end();
  }
} catch (error) {
  // Solo el mensaje: el detalle de PostgreSQL puede incluir datos de pacientes.
  const motivo = error instanceof Error ? error.message || error.name : String(error);
  console.error(`No se ha podido cargar la demostración: ${motivo}`);
  process.exitCode = 1;
}
