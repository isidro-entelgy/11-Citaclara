-- UNIQUE (clinica_id, id) permite que cita exija que todo sea de la misma clínica (FR-019).

CREATE TABLE profesional (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id uuid NOT NULL REFERENCES clinica (id),
  nombre text NOT NULL CHECK (btrim(nombre) <> ''),
  especialidad text NOT NULL CHECK (btrim(especialidad) <> ''),
  UNIQUE (clinica_id, id)
);

CREATE TABLE servicio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id uuid NOT NULL REFERENCES clinica (id),
  nombre text NOT NULL CHECK (btrim(nombre) <> ''),
  especialidad text NOT NULL CHECK (btrim(especialidad) <> ''),
  duracion_min integer NOT NULL CHECK (duracion_min > 0),
  precio_centimos integer NOT NULL CHECK (precio_centimos >= 0),
  UNIQUE (clinica_id, id)
);

CREATE TABLE paciente (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinica_id uuid NOT NULL REFERENCES clinica (id),
  nombre text NOT NULL CHECK (btrim(nombre) <> ''),
  telefono text NOT NULL CHECK (btrim(telefono) <> ''),
  email text CHECK (email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  UNIQUE (clinica_id, id)
);
