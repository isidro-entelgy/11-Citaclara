import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { type Acceso, type Contexto, verificarAcceso } from "./acceso.ts";

export const COOKIE_ACCESO = "acceso";

/** Contexto de quien llama, sin comprobarlo: lo hace cada función del servidor. */
export async function leerContexto(): Promise<Contexto> {
  const idAcceso = (await cookies()).get(COOKIE_ACCESO)?.value;
  return { idAcceso, reloj: () => new Date() };
}

/** Contexto y acceso de quien navega. Sin un acceso vigente, lleva a la entrada. */
export async function exigirAcceso(): Promise<{ contexto: Contexto; acceso: Acceso }> {
  const contexto = await leerContexto();
  const acceso = await verificarAcceso(contexto);
  if (!acceso) redirect("/entrar");
  return { contexto, acceso };
}
