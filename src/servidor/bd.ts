import postgres from "postgres";

// En desarrollo, Next.js recarga los módulos: la conexión se guarda fuera para no abrir otra cada vez.
const global = globalThis as { bdCitaclara?: postgres.Sql };

/** Conexión única a PostgreSQL. Se abre con la primera consulta, no al compilar. */
export function bd(): postgres.Sql {
  if (!global.bdCitaclara) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("Falta DATABASE_URL. Copia .env.example como .env.local.");
    global.bdCitaclara = postgres(url);
  }
  return global.bdCitaclara;
}
