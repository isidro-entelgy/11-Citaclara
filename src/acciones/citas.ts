"use server";

import { refresh } from "next/cache";
import type { Cita, Resultado } from "@/dominio/tipos";
import * as servidor from "@/servidor/citas";
import { comoTextos, ejecutar } from "./comun";

export async function crearCita(datos: servidor.DatosDeCita): Promise<Resultado<{ cita: Cita }>> {
  const resultado = await ejecutar("crearCita", (contexto) =>
    servidor.crearCita(
      contexto,
      comoTextos(datos, ["profesionalId", "servicioId", "pacienteId", "fecha", "hora"]),
    ),
  );
  // Descarta las agendas que el navegador conserve para volver atrás: ya no están al día.
  if (resultado.ok) refresh();
  return resultado;
}
