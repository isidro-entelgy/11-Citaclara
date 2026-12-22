CREATE TABLE cita (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id uuid NOT NULL REFERENCES clinica (id),
  profesional_id uuid NOT NULL,
  servicio_id uuid NOT NULL,
  paciente_id uuid NOT NULL,
  inicio timestamptz NOT NULL,
  fin timestamptz NOT NULL,
  estado text NOT NULL DEFAULT 'reservada',

  -- FR-019: profesional, servicio y paciente son de la clínica de la cita.
  FOREIGN KEY (clinica_id, profesional_id) REFERENCES profesional (clinica_id, id),
  FOREIGN KEY (clinica_id, servicio_id) REFERENCES servicio (clinica_id, id),
  FOREIGN KEY (clinica_id, paciente_id) REFERENCES paciente (clinica_id, id),

  -- RN3
  CONSTRAINT cita_fin_posterior CHECK (fin > inicio),
  -- RN4
  CONSTRAINT cita_estado_conocido
    CHECK (estado IN ('reservada', 'completada', 'cancelada', 'no_asistida')),
  -- RN8
  CONSTRAINT cita_cuarto_de_hora
    CHECK (date_bin('15 minutes', inicio, timestamptz '2000-01-01 00:00:00+00') = inicio),
  -- RN1: el intervalo incluye el inicio y excluye el fin, así que las citas contiguas son válidas.
  CONSTRAINT cita_sin_solape EXCLUDE USING gist (
    profesional_id WITH =,
    tstzrange(inicio, fin) WITH &&
  ) WHERE (estado IN ('reservada', 'completada'))
);
