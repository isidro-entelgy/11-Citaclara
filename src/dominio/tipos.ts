export type EstadoCita = "reservada" | "completada" | "cancelada" | "no_asistida";

/** RN9: por dónde se canceló una cita, no quién lo decidió. `email` es el enlace del recordatorio. */
export type CanalCancelacion = "recepcion" | "portal" | "email";

export type Profesional = {
  id: string;
  nombre: string;
  especialidad: string;
};

export type Servicio = {
  id: string;
  nombre: string;
  especialidad: string;
  duracionMin: number;
  precioCentimos: number;
};

export type Paciente = {
  id: string;
  nombre: string;
  telefono: string;
  email: string | null;
};

export type Cita = {
  id: string;
  profesionalId: string;
  servicioId: string;
  pacienteId: string;
  inicio: Date;
  fin: Date;
  estado: EstadoCita;
};

/** Datos que se pueden rechazar por no ser válidos. */
export type Campo =
  "profesional" | "servicio" | "paciente" | "fecha" | "hora" | "nombre" | "telefono" | "email";

export type Motivo =
  | "clave_incorrecta"
  | "acceso_caducado"
  | "datos_no_validos"
  | "no_encontrado"
  | "hueco_ocupado"
  | "hora_pasada"
  | "servicio_no_corresponde"
  | "clinica_cerrada"
  | "fuera_de_horario"
  | "inicio_no_permitido"
  | "aun_no_empezada"
  | "ya_no_reservada";

export type Rechazo = { ok: false; motivo: Motivo; mensaje: string; campo?: Campo };

export type Resultado<T extends object> = ({ ok: true } & T) | Rechazo;
