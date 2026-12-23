# Modelo de datos: Núcleo de agenda

**Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

PostgreSQL 18. Los identificadores son `uuid`. Salvo indicación contraria, los campos son obligatorios.

```text
clinica 1 ── * profesional ─┐
        1 ── * servicio ────┼── * cita
        1 ── * paciente ────┘
        1 ── * acceso
```

## Tablas

### clinica

| Campo | Tipo | Reglas |
|---|---|---|
| `id` | uuid | Clave primaria |
| `nombre` | text | No vacío |
| `clave_huella` | bytea | Única; nunca se guarda ni se registra la clave en claro |
| `demo_semilla` | text, opcional | Solo en clínicas de demostración |
| `demo_fecha_referencia` | date, opcional | Fecha de la primera carga; presente si y solo si hay semilla |

### profesional

| Campo | Tipo | Reglas |
|---|---|---|
| `id` | uuid | Clave primaria |
| `clinica_id` | uuid | Referencia a `clinica` |
| `nombre` | text | No vacío |
| `especialidad` | text | No vacía |

### servicio

| Campo | Tipo | Reglas |
|---|---|---|
| `id` | uuid | Clave primaria |
| `clinica_id` | uuid | Referencia a `clinica` |
| `nombre` | text | No vacío |
| `especialidad` | text | No vacía |
| `duracion_min` | integer | Mayor que 0 |
| `precio_centimos` | integer | Mayor o igual que 0 |

### paciente

| Campo | Tipo | Reglas |
|---|---|---|
| `id` | uuid | Clave primaria |
| `clinica_id` | uuid | Referencia a `clinica` |
| `nombre` | text | No vacío tras quitar espacios |
| `telefono` | text | No vacío; puede repetirse entre fichas |
| `email` | text, opcional | Formato válido si se indica; vacío se guarda como nulo |

### cita

| Campo | Tipo | Reglas |
|---|---|---|
| `id` | uuid | Clave primaria |
| `clinica_id` | uuid | Referencia a `clinica` |
| `profesional_id` | uuid | Profesional de la misma clínica |
| `servicio_id` | uuid | Servicio de la misma clínica |
| `paciente_id` | uuid | Paciente de la misma clínica |
| `inicio` | timestamptz | Múltiplo de 15 minutos |
| `fin` | timestamptz | Posterior a `inicio`; lo calcula el sistema |
| `estado` | text | `reservada`, `completada`, `cancelada` o `no_asistida`; por defecto `reservada` |
| `cancelada_desde` | text, opcional | Canal de cancelación: `recepcion`, `portal` o `email`. Presente si y solo si `estado = 'cancelada'` |

### acceso

| Campo | Tipo | Reglas |
|---|---|---|
| `huella` | bytea | Clave primaria; huella SHA-256 del identificador de la cookie |
| `clinica_id` | uuid | Referencia a `clinica` |
| `caduca_en` | timestamptz | Momento de entrada más 12 horas; no se prolonga |

La tabla de control de migraciones es interna y no forma parte del modelo de negocio.

## Restricciones principales

- **Sin solape (RN1)**, con el nombre `cita_sin_solape`:

  ```sql
  EXCLUDE USING gist (
    profesional_id WITH =,
    tstzrange(inicio, fin) WITH &&
  ) WHERE (estado IN ('reservada', 'completada'))
  ```

- **Misma clínica (FR-019)**: `profesional`, `servicio` y `paciente` tienen `UNIQUE (clinica_id, id)`, y
  `cita` los referencia con claves foráneas compuestas `(clinica_id, …_id)`.
- **Canal de cancelación (RN9)**: `cita_canal_conocido` limita los valores y `cita_canal_si_cancelada` exige
  `(estado = 'cancelada') = (cancelada_desde IS NOT NULL)`. La migración `004_canal_cancelacion.sql` pone
  `recepcion` en las canceladas que ya existían.

## Dónde se aplica cada regla

| Regla | Aplicación | Base de datos |
|---|---|---|
| RN1 sin solape | Turno por profesional y mensaje | Restricción de exclusión |
| RN2 inicio no pasado | Al registrar, con el reloj del servidor | — (la demostración está exenta) |
| RN3 fin calculado | Inicio más duración del servicio | `fin > inicio` |
| RN4 estados | Cambio condicionado a `estado = 'reservada'` | Lista de valores permitidos |
| RN6 especialidad | Compara profesional y servicio | — |
| RN7 horario | En hora de Madrid, lunes a viernes, 9:00–20:00 | — |
| RN8 cada 15 minutos | Al registrar | Comprobación sobre `inicio` |
| RN9 canal | Lo fija el servidor al cancelar, nunca el formulario | `cita_canal_conocido` y `cita_canal_si_cancelada` |
| FR-019 misma clínica | La clínica procede del acceso, nunca del formulario | Claves foráneas compuestas |

## Estados de la cita

```text
                 ┌─ completada    desde la hora de inicio; ocupa tiempo
reservada ───────┼─ no asistida   desde la hora de inicio; libera el hueco
(ocupa tiempo)   └─ cancelada     en cualquier momento; libera el hueco
```

Los tres estados finales son definitivos.

## Transacciones

**Registrar una cita**

1. Comprobar el acceso y obtener su clínica.
2. Bloquear la fila del profesional, filtrada por clínica.
3. Leer servicio y paciente de esa clínica.
4. Tomar la hora actual, después de obtener el turno, y validar RN2, RN6, RN7 y RN8.
5. Calcular el fin e insertar. Un error `23P01` de `cita_sin_solape` significa hueco ocupado.

**Cambiar el estado**

1. Comprobar el acceso y localizar la cita dentro de su clínica.
2. Bloquear la fila del profesional.
3. Tomar la hora actual y validar FR-016.
4. Actualizar solo si sigue `reservada`. Si se cancela, la misma escritura guarda `cancelada_desde`, que
   desde la agenda es siempre `recepcion`. Cero filas significa que otra persona la cambió antes.

La carga de demostración bloquea también a los profesionales, siempre en orden de `id`. Toda feature
futura que escriba en la agenda debe seguir el mismo orden: profesional primero, cita después.

## Datos calculados

**Huecos libres**: horario de 9:00 a 20:00 menos los intervalos de citas `reservada` o `completada`. No
se guardan. Sábados y domingos no hay huecos. Un hueco pasado se muestra, pero no se puede reservar.

**Hora propuesta (FR-013)**: el primer múltiplo de 15 minutos que no sea anterior al inicio del hueco ni
al momento actual, y que quede dentro del hueco. Si no existe, el hueco no ofrece alta.
