-- RN9: por dónde se canceló cada cita.
ALTER TABLE cita ADD COLUMN cancelada_desde text;

-- Hasta ahora solo se podía cancelar en recepción.
UPDATE cita SET cancelada_desde = 'recepcion' WHERE estado = 'cancelada';

ALTER TABLE cita
  ADD CONSTRAINT cita_canal_conocido
    CHECK (cancelada_desde IN ('recepcion', 'portal', 'email')),
  ADD CONSTRAINT cita_canal_si_cancelada
    CHECK ((estado = 'cancelada') = (cancelada_desde IS NOT NULL));
