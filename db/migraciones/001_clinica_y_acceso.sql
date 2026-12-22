CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS unaccent;

CREATE TABLE clinica (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre text NOT NULL CHECK (btrim(nombre) <> ''),
  -- Huella scrypt: la clave nunca se guarda en claro.
  clave_huella bytea NOT NULL UNIQUE,
  demo_semilla text,
  demo_fecha_referencia date,
  CONSTRAINT clinica_demo_completa
    CHECK ((demo_semilla IS NULL) = (demo_fecha_referencia IS NULL))
);

CREATE TABLE acceso (
  -- Huella SHA-256 del identificador que guarda el navegador.
  huella bytea PRIMARY KEY,
  clinica_id uuid NOT NULL REFERENCES clinica (id),
  caduca_en timestamptz NOT NULL
);
