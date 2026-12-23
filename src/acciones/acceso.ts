"use server";

import { cookies } from "next/headers";
import { RedirectType, redirect } from "next/navigation";
import type { Rechazo } from "@/dominio/tipos";
import * as servidor from "@/servidor/acceso";
import { COOKIE_ACCESO } from "@/servidor/sesion";
import { comoTexto, ejecutar } from "./comun";

/** Recibe el formulario entero para que la clave nunca acabe en la dirección, ni sin JavaScript. */
export async function entrar(_anterior: Rechazo | null, datos: FormData): Promise<Rechazo> {
  const clave = datos instanceof FormData ? comoTexto(datos.get("clave")) : "";
  const resultado = await ejecutar("entrar", ({ reloj }) => servidor.entrar(clave, reloj));
  if (!resultado.ok) return resultado;

  (await cookies()).set(COOKIE_ACCESO, resultado.idAcceso, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: resultado.caducaEn,
  });
  redirect("/agenda", RedirectType.replace);
}

export async function salir(): Promise<void> {
  await ejecutar("salir", servidor.salir);
  (await cookies()).delete(COOKIE_ACCESO);
  redirect("/entrar", RedirectType.replace);
}

/** Lo pregunta una página ya abierta, para no seguir mostrando datos sin acceso. */
export async function tieneAcceso(): Promise<boolean> {
  return ejecutar("tieneAcceso", async (contexto) => {
    return (await servidor.verificarAcceso(contexto)) !== null;
  });
}
