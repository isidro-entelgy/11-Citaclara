import { FALLO_INESPERADO } from "@/dominio/mensajes";
import type { Contexto } from "@/servidor/acceso";
import { leerContexto } from "@/servidor/sesion";

/** Una acción se puede invocar con cualquier cosa: lo que no sea texto se trata como vacío. */
export function comoTexto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}

export function comoTextos<C extends string>(entrada: unknown, campos: C[]): Record<C, string> {
  const objeto = (typeof entrada === "object" && entrada !== null ? entrada : {}) as Partial<
    Record<C, unknown>
  >;
  return Object.fromEntries(campos.map((c) => [c, comoTexto(objeto[c])])) as Record<C, string>;
}

/**
 * Ejecuta una operación con el contexto de quien llama. Los errores de PostgreSQL pueden incluir
 * nombres y teléfonos en su mensaje y su detalle, así que solo se registran el código y las líneas
 * de código por las que pasó.
 */
export async function ejecutar<T>(
  operacion: string,
  hacer: (contexto: Contexto) => Promise<T>,
): Promise<T> {
  const contexto = await leerContexto();
  try {
    return await hacer(contexto);
  } catch (error) {
    const { name, code, stack } = error as { name?: string; code?: string; stack?: string };
    const lineas = stack?.split("\n").filter((linea) => /^\s+at /.test(linea));
    console.error(`Fallo en ${operacion}:`, name, code ?? "", `\n${lineas?.join("\n") ?? ""}`);
    throw new Error(FALLO_INESPERADO);
  }
}
