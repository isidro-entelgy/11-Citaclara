import { randomBytes } from "node:crypto";
import postgres from "postgres";
import { migrar } from "../../scripts/migrar.ts";

const NOMBRE = "citaclara_pruebas";

/** Devuelve la dirección solo si es la de la base de pruebas; si no, se niega a seguir. */
export function exigirBasePruebas(url: string | undefined): string {
  if (!url) throw new Error("Falta DATABASE_URL_PRUEBAS. Copia .env.example como .env.local.");
  const nombre = new URL(url).pathname.slice(1);
  if (nombre !== NOMBRE) {
    throw new Error(`Las pruebas solo pueden usar la base «${NOMBRE}», no «${nombre}».`);
  }
  return url;
}

/** Crea la base de pruebas si no existe y aplica las migraciones pendientes. */
export async function prepararBasePruebas(): Promise<void> {
  const url = exigirBasePruebas(process.env.DATABASE_URL_PRUEBAS);
  const servidor = new URL(url);
  servidor.pathname = "/postgres";

  const sql = postgres(servidor.href, { max: 1 });
  try {
    const existentes = await sql`SELECT 1 FROM pg_database WHERE datname = ${NOMBRE}`;
    if (existentes.length === 0) await sql`CREATE DATABASE ${sql(NOMBRE)}`;
    // Sin esperar al disco en cada escritura, que con Docker agotaba el tiempo de los tests. Solo
    // afecta a lo que sobrevive a un apagón: bloqueos, transacciones y restricciones no cambian.
    await sql`ALTER DATABASE ${sql(NOMBRE)} SET synchronous_commit = off`;
  } finally {
    await sql.end();
  }
  await migrar(url);
}

/** Crea y migra una base vacía para un solo test. `borrar` la elimina con sus conexiones. */
export async function crearBaseTemporal() {
  const pruebas = exigirBasePruebas(process.env.DATABASE_URL_PRUEBAS);
  const nombre = `${NOMBRE}_${randomBytes(6).toString("hex")}`;
  const url = new URL(pruebas);
  url.pathname = `/${nombre}`;

  const servidor = postgres(pruebas, { max: 1, onnotice: () => {} });
  await servidor`CREATE DATABASE ${servidor(nombre)}`;
  const sql = postgres(url.href);
  const borrar = async () => {
    await sql.end();
    await servidor`DROP DATABASE IF EXISTS ${servidor(nombre)} WITH (FORCE)`;
    await servidor.end();
  };
  try {
    await servidor`ALTER DATABASE ${servidor(nombre)} SET synchronous_commit = off`;
    await migrar(url.href);
  } catch (error) {
    await borrar();
    throw error;
  }
  return { url: url.href, sql, borrar };
}
