import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { type Acceso, type Contexto, verificarAcceso } from "./acceso.ts";

export const COOKIE_ACCESO = "acceso";

/** Contexto y acceso de quien navega. Sin un acceso vigente, lleva a la entrada. */
export async function exigirAcceso(): Promise<{ contexto: Contexto; acceso: Acceso }> {
  const idAcceso = (await cookies()).get(COOKIE_ACCESO)?.value;
  const contexto: Contexto = { idAcceso, reloj: () => new Date() };
  const acceso = await verificarAcceso(contexto);
  if (!acceso) redirect("/entrar");
  return { contexto, acceso };
}
