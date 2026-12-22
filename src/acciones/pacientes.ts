"use server";

import type { Paciente, Resultado } from "@/dominio/tipos";
import * as servidor from "@/servidor/pacientes";
import { comoTexto, comoTextos, ejecutar } from "./comun";

export async function buscarPacientes(
  texto: string,
): Promise<Resultado<{ pacientes: servidor.PacienteEncontrado[]; hayMas: boolean }>> {
  return ejecutar("buscarPacientes", (contexto) =>
    servidor.buscarPacientes(contexto, comoTexto(texto)),
  );
}

export async function crearPaciente(
  datos: servidor.DatosDePaciente,
): Promise<Resultado<{ paciente: Paciente }>> {
  return ejecutar("crearPaciente", (contexto) =>
    servidor.crearPaciente(contexto, comoTextos(datos, ["nombre", "telefono", "email"])),
  );
}
