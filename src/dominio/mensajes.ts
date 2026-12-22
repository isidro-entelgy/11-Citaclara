import type { Campo, Motivo, Rechazo } from "./tipos.ts";

export const FALLO_INESPERADO = "No hemos podido completar la operación. Inténtalo de nuevo.";

type MotivoConProfesional = "hueco_ocupado" | "servicio_no_corresponde";
type MotivoFijo = Exclude<Motivo, MotivoConProfesional | "datos_no_validos">;

const FIJOS: Record<MotivoFijo, string> = {
  clave_incorrecta: "La clave no es correcta. Revísala e inténtalo de nuevo.",
  acceso_caducado: "Tu acceso ha terminado. Introduce de nuevo la clave de la clínica.",
  no_encontrado: "Ese dato ya no está disponible. Vuelve a elegirlo.",
  hora_pasada: "Esa hora ya ha pasado. Elige otra.",
  clinica_cerrada: "La clínica cierra los sábados y domingos.",
  fuera_de_horario: "La cita debe empezar y terminar entre las 9:00 y las 20:00.",
  inicio_no_permitido:
    "Las citas empiezan cada 15 minutos: en punto, y cuarto, y media o menos cuarto.",
  aun_no_empezada: "Podrás marcarla cuando llegue su hora de inicio.",
  ya_no_reservada: "Esta cita ya no está reservada y no se puede cambiar.",
};

const CON_PROFESIONAL: Record<MotivoConProfesional, (profesional: string) => string> = {
  hueco_ocupado: (profesional) => `${profesional} ya tiene una cita a esa hora. Elige otra hora.`,
  servicio_no_corresponde: (profesional) => `${profesional} no ofrece ese servicio. Elige otro.`,
};

const POR_CAMPO: Record<Campo, string> = {
  profesional: "Elige un profesional.",
  servicio: "Elige un servicio.",
  paciente: "Elige un paciente.",
  fecha: "Elige el día de la cita.",
  hora: "Elige la hora de la cita.",
  nombre: "Escribe el nombre del paciente.",
  telefono: "Escribe el teléfono del paciente.",
  email: "Revisa el email del paciente o déjalo vacío.",
};

export function rechazar(motivo: MotivoFijo): Rechazo {
  return { ok: false, motivo, mensaje: FIJOS[motivo] };
}

export function rechazarPorProfesional(motivo: MotivoConProfesional, profesional: string): Rechazo {
  return { ok: false, motivo, mensaje: CON_PROFESIONAL[motivo](profesional) };
}

export function rechazarDato(campo: Campo): Rechazo {
  return { ok: false, motivo: "datos_no_validos", mensaje: POR_CAMPO[campo], campo };
}
