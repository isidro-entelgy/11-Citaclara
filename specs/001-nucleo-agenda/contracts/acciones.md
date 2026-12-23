# Contrato: operaciones del servidor

**Plan**: [../plan.md](../plan.md) | **Datos**: [../data-model.md](../data-model.md)

No hay API pública. Las pantallas leen mediante funciones de servidor y escriben mediante acciones de
servidor. Como una acción se puede invocar directamente, cada una valida su entrada y el acceso.

## Normas comunes

- Salvo `entrar`, toda operación exige un acceso vigente. La clínica sale del acceso, nunca de la entrada.
- Un identificador de otra clínica se trata igual que uno inexistente.
- `fecha` es `AAAA-MM-DD` y `hora` es `HH:MM`, ambas en hora de Madrid. Son formatos internos: en
  pantalla se aplica FR-020.
- Las acciones devuelven `{ ok: true, … }` o `{ ok: false, motivo, mensaje, campo? }`.
- Un fallo inesperado muestra «No hemos podido completar la operación. Inténtalo de nuevo.» El detalle
  técnico se registra en el servidor sin claves ni datos de pacientes.

## Acceso

| Operación | Entrada | Resultado |
|---|---|---|
| `entrar` | `clave` | Crea el acceso y abre la agenda de hoy. Rechazo: `clave_incorrecta` |
| `salir` | — | Anula el acceso y muestra la entrada. Repetirla no falla |

## Lectura

| Operación | Entrada | Resultado |
|---|---|---|
| `obtenerAgenda` | `profesionalId`, `fecha` | Profesional, fecha, si está cerrada, citas, huecos con su hora propuesta y citas que no ocupan tiempo |
| `obtenerCatalogo` | — | Profesionales y servicios de la clínica, con duración y precio |
| `buscarPacientes` | `texto` | Hasta 20 fichas (`id`, `nombre`, `telefono`) e indicación de si hay más |

- `buscarPacientes` es una acción para que nombres y teléfonos no aparezcan en la dirección web.
- Busca por parte del nombre, sin distinguir mayúsculas ni tildes, o por parte del teléfono, sin tener en
  cuenta espacios ni signos. Si hay más de 20 resultados, invita a escribir más.

## Escritura

### `crearPaciente`

Entrada: `nombre`, `telefono`, `email?`. Devuelve la ficha creada. Rechazo: `datos_no_validos` con el
campo afectado. Es independiente del alta, así que la ficha se conserva si la cita se rechaza.

### `crearCita`

Entrada: `profesionalId`, `servicioId`, `pacienteId`, `fecha`, `hora`. No acepta fin, precio ni estado.
Devuelve la cita creada.

### `cambiarEstadoCita`

Entrada: `citaId`, `estado` (`completada`, `cancelada` o `no_asistida`). La confirmación previa se pide en
pantalla. No acepta el canal de cancelación: al cancelar, el sistema registra `recepcion` (RN9).

## Motivos de rechazo

| Motivo | Regla | Mensaje |
|---|---|---|
| `clave_incorrecta` | FR-018 | «La clave no es correcta. Revísala e inténtalo de nuevo.» |
| `acceso_caducado` | FR-018 | «Tu acceso ha terminado. Introduce de nuevo la clave de la clínica.» |
| `datos_no_validos` | FR-001, FR-006 | Según el campo, por ejemplo «Escribe el teléfono del paciente.» |
| `no_encontrado` | FR-019 | «Ese dato ya no está disponible. Vuelve a elegirlo.» |
| `hueco_ocupado` | RN1 | «{Profesional} ya tiene una cita a esa hora. Elige otra hora.» |
| `hora_pasada` | RN2 | «Esa hora ya ha pasado. Elige otra.» |
| `servicio_no_corresponde` | RN6 | «{Profesional} no ofrece ese servicio. Elige otro.» |
| `clinica_cerrada` | RN7 | «La clínica cierra los sábados y domingos.» |
| `fuera_de_horario` | RN7 | «La cita debe empezar y terminar entre las 9:00 y las 20:00.» |
| `inicio_no_permitido` | RN8 | «Las citas empiezan cada 15 minutos: en punto, y cuarto, y media o menos cuarto.» |
| `aun_no_empezada` | FR-016 | «Podrás marcarla cuando llegue su hora de inicio.» |
| `ya_no_reservada` | RN4 | «Esta cita ya no está reservada y no se puede cambiar.» |

Si se incumplen varias reglas, se comunica la primera en este orden: datos, existencia, RN6, RN8, RN7,
RN2 y RN1.
