import { readdir, readFile } from "node:fs/promises";
import postgres from "postgres";

const CARPETA = new URL("../db/migraciones/", import.meta.url);
const TURNO_MIGRACIONES = 20261222;

/** Aplica en orden las migraciones pendientes, cada una en su transacción. Devuelve sus nombres. */
export async function migrar(url: string): Promise<string[]> {
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  try {
    // Si se lanza dos veces a la vez, la segunda espera. El turno se libera al cerrar la conexión.
    await sql`SELECT pg_advisory_lock(${TURNO_MIGRACIONES})`;
    await sql`
      CREATE TABLE IF NOT EXISTS migracion (
        nombre text PRIMARY KEY,
        aplicada_en timestamptz NOT NULL DEFAULT now()
      )`;
    const aplicadas = new Set(
      (await sql<{ nombre: string }[]>`SELECT nombre FROM migracion`).map((m) => m.nombre),
    );
    const archivos = (await readdir(CARPETA)).filter((a) => a.endsWith(".sql")).sort();
    const pendientes = archivos.filter((a) => !aplicadas.has(a));

    for (const nombre of pendientes) {
      const contenido = await readFile(new URL(nombre, CARPETA), "utf8");
      await sql.begin(async (tx) => {
        await tx.unsafe(contenido);
        await tx`INSERT INTO migracion (nombre) VALUES (${nombre})`;
      });
    }
    return pendientes;
  } finally {
    await sql.end();
  }
}

if (import.meta.main) {
  try {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Falta DATABASE_URL. Copia .env.example como .env.local.");
    const aplicadas = await migrar(url);
    console.log(
      aplicadas.length > 0
        ? `Migraciones aplicadas: ${aplicadas.join(", ")}`
        : "La base de datos ya estaba al día.",
    );
  } catch (error) {
    console.error("No se han podido aplicar las migraciones.", error);
    process.exitCode = 1;
  }
}
