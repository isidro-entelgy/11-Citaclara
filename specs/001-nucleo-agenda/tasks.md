---
description: "Lista de tareas del núcleo de agenda"
---

# Tareas: Núcleo de agenda

**Entrada**: documentos de diseño de `specs/001-nucleo-agenda/`

**Requisitos previos**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/](./contracts/) y [quickstart.md](./quickstart.md)

**Pruebas**: obligatorias por los principios III y VI de la constitución. En cada historia se escriben antes
que el código, y deben fallar por el motivo esperado antes de implementar.

## Formato: `- [ ] ID [P] [Historia] Descripción`

- **[P]**: se puede hacer a la vez que las demás tareas [P] de su mismo bloque, una vez terminadas sus
  dependencias; no comparte archivos con ellas.
- **[US1]…[US5]**: historia de la spec a la que pertenece.

## Normas para todas las tareas

- El título de cada test cita lo que comprueba: `[RN1]`, `[FR-006]`, `[H1-E5]` (historia 1, escenario 5) o
  `[SC-001]`.
- Las funciones de `src/servidor/` reciben un contexto con el identificador de acceso y un reloj
  `() => Date`; comprueban el acceso y obtienen de él la clínica. Así se prueban sin Next.js.
- `src/dominio/` no importa Next.js ni la base de datos. Los módulos que usan los scripts emplean
  importaciones relativas con extensión `.ts`.
- Motivos y mensajes de rechazo: solo los de [contracts/acciones.md](./contracts/acciones.md).
- Ningún registro ni dirección web contiene claves, nombres, teléfonos o emails.

---

## Fase 1: Preparación

**Objetivo**: proyecto que compila, con sus herramientas de prueba comprobadas.

- [X] T001 Obtener de la persona responsable del producto la aprobación de `specs/001-nucleo-agenda/spec.md` y su propietario; reflejar el estado en la spec y crear `specs/MAPA.md` con spec, propietario y estado. Un agente no puede decidir ninguno de los dos datos. **Bloquea todas las demás tareas**
- [X] T002 Crear la aplicación con `create-next-app` 16.5.3 en una carpeta temporal y trasladarla a la raíz sin sobrescribir archivos existentes; en `package.json`, fijar las versiones de [research.md](./research.md) (D1, D2, D5, D6 y D9), usar `@types/node` 24, definir los comandos `dev`, `build`, `start`, `verificar`, `test`, `test:e2e`, `migrar` y `demo` de [quickstart.md](./quickstart.md) y generar `package-lock.json`
- [X] T003 [P] Activar el modo estricto y las importaciones con extensión `.ts` en `tsconfig.json`, y desactivar `cacheComponents` en `next.config.ts`
- [X] T004 [P] Configurar formato y análisis con Biome 2 en `biome.json`
- [X] T005 [P] Definir PostgreSQL 18.7 con comprobación de salud y volumen propio, accesible solo desde el equipo local, en `compose.yaml`; documentar `DATABASE_URL`, `DATABASE_URL_PRUEBAS`, `CLAVE_SAL` y `CLAVE_DEMO` sin valores reales en `.env.example`; excluir `.env.local` en `.gitignore`
- [X] T006 [P] Configurar Vitest 5 con proyectos de unidad e integración en `vitest.config.ts` y comprobar que ejecuta TypeScript 7 con un test mínimo en `tests/unidad/entorno.test.ts`
- [X] T007 [P] Configurar Playwright con Chromium, tamaños de 1366 y 360 px y servidor compilado en el puerto 3100 contra `DATABASE_URL_PRUEBAS` en `playwright.config.ts`; comprobar Playwright y axe con un test mínimo que no necesite base de datos en `tests/e2e/entorno.spec.ts`
- [X] T008 Inicializar shadcn/ui con Base UI en `components.json` y añadir a `src/components/ui/` solo los componentes que piden las pantallas: botón, campo, etiqueta, selector, diálogo y aviso
- [X] T009 Definir en `src/app/globals.css` las variables OKLCH, tamaños, bordes, foco y movimiento reducido de la dirección visual de [contracts/pantallas.md](./contracts/pantallas.md), y cargar Geist Variable con idioma `es-ES` en `src/app/layout.tsx`

**Control**: `npm run verificar` y los tests mínimos terminan en verde.

---

## Fase 2: Base común

**Objetivo**: datos, acceso y piezas compartidas. **Bloquea todas las historias.**

- [X] T010 Implementar la conexión única a PostgreSQL en `src/servidor/bd.ts` y el aplicador de migraciones, ordenado, transaccional y repetible, en `scripts/migrar.ts`
- [X] T011 [P] Crear las extensiones y las tablas `clinica` y `acceso` en `db/migraciones/001_clinica_y_acceso.sql`, según data-model.md `clinica.id`, data-model.md `clinica.nombre`, data-model.md `clinica.clave_huella`, data-model.md `clinica.demo_semilla`, data-model.md `clinica.demo_fecha_referencia`, data-model.md `acceso.huella`, data-model.md `acceso.clinica_id` y data-model.md `acceso.caduca_en`
- [X] T012 [P] Crear las tablas `profesional`, `servicio` y `paciente` en `db/migraciones/002_catalogo_y_pacientes.sql`, con `UNIQUE (clinica_id, id)` en las tres, según data-model.md `profesional.id`, data-model.md `profesional.clinica_id`, data-model.md `profesional.nombre`, data-model.md `profesional.especialidad`, data-model.md `servicio.id`, data-model.md `servicio.clinica_id`, data-model.md `servicio.nombre`, data-model.md `servicio.especialidad`, data-model.md `servicio.duracion_min`, data-model.md `servicio.precio_centimos`, data-model.md `paciente.id`, data-model.md `paciente.clinica_id`, data-model.md `paciente.nombre`, data-model.md `paciente.telefono` y data-model.md `paciente.email`
- [X] T013 [P] Crear la tabla `cita`, sus claves foráneas compuestas y la restricción `cita_sin_solape` en `db/migraciones/003_citas.sql`, según «Restricciones principales» de data-model.md y data-model.md `cita.id`, data-model.md `cita.clinica_id`, data-model.md `cita.profesional_id`, data-model.md `cita.servicio_id`, data-model.md `cita.paciente_id`, data-model.md `cita.inicio`, data-model.md `cita.fin` y data-model.md `cita.estado`
- [X] T014 Crear en `tests/utilidades/base-pruebas.ts` la preparación que genera y migra `citaclara_pruebas` y se niega a usar la base de desarrollo; usarla como preparación global de Vitest en `tests/integracion/preparacion.ts` y de Playwright en `tests/e2e/preparacion.ts`, enlazadas desde `vitest.config.ts` y `playwright.config.ts`; y crear utilidades que crean una clínica aislada con catálogo, paciente, citas y acceso en `tests/utilidades/clinica.ts`
- [X] T015 Comprobar en `tests/integracion/esquema.test.ts` que la base rechaza por sí sola solapes `[RN1]`, inicios fuera del cuarto de hora `[RN8]`, estados desconocidos `[RN4]` y citas que mezclan clínicas `[FR-019]`, y que repetir las migraciones no cambia nada
- [X] T016 [P] Definir los tipos del negocio, los motivos de rechazo y sus mensajes exactos en `src/dominio/tipos.ts` y `src/dominio/mensajes.ts`
- [X] T017 [P] Escribir los tests de fechas, horas, precios y cambio de hora de marzo y octubre `[FR-020]` en `tests/unidad/formato.test.ts`
- [X] T018 Implementar las conversiones de hora de Madrid con `Temporal` en `src/dominio/tiempo.ts` y los formatos `es-ES` en `src/dominio/formato.ts`
- [X] T019 [P] Escribir los tests de creación, validez, caducidad exacta a las 12 horas sin prórroga y clínica de un acceso `[FR-018]` en `tests/integracion/acceso.test.ts`
- [X] T020 Implementar huellas `scrypt` y SHA-256, creación y verificación del acceso en `src/servidor/acceso.ts`, y la lectura de la cookie con envío a `/entrar` si no es válida en `src/servidor/sesion.ts`
- [X] T021 Implementar en `src/servidor/turno.ts` la transacción que bloquea al profesional de la clínica antes de escribir en la agenda, según «Transacciones» de data-model.md
- [X] T022 Crear la cabecera común en `src/components/cabecera.tsx`, la redirección inicial en `src/app/page.tsx`, una entrada provisional sin datos en `src/app/entrar/page.tsx`, una agenda provisional con profesional y fecha en `src/app/agenda/page.tsx` y el aviso de fallo inesperado en `src/app/error.tsx`

**Control**: esquema, acceso y formatos en verde. Las historias pueden empezar.

---

## Fase 3: Historia 1 - Reservar una cita sin solapes (P1) 🎯 MVP

**Objetivo**: registrar una cita válida o explicar por qué no se puede, sin solapes jamás.

**Prueba independiente**: con una clínica de prueba y un acceso creado por las utilidades, registrar una cita
desde `/citas/nueva` e intentar otras que la pisen, una a una y a la vez.

### Pruebas de la historia 1

- [X] T023 [P] [US1] Escribir los tests de horario, cuartos de hora, hora pasada, especialidad, fin calculado y orden de los rechazos `[RN2] [RN3] [RN6] [RN7] [RN8]` en `tests/unidad/reglas-cita.test.ts`
- [X] T024 [P] [US1] Escribir los tests de alta `[H1-E1]` a `[H1-E7]`, `[H1-E9]` y `[H1-E10]`, de solape por cada lado, del mismo paciente con dos profesionales y de datos de otra clínica en `tests/integracion/crear-cita.test.ts`
- [X] T025 [P] [US1] Escribir el test de 100 rondas de 10 reservas simultáneas `[RN1] [H1-E5] [SC-001]`, que exige una cita, nueve `hueco_ocupado` y ningún otro error por ronda, y añadir reservas simultáneas que se pisan solo en parte, en `tests/integracion/solape-simultaneo.test.ts`
- [X] T026 [P] [US1] Escribir los tests de búsqueda por nombre sin tildes o por teléfono, límite de 20, creación de ficha y separación entre clínicas `[FR-005] [FR-006] [FR-019]` en `tests/integracion/pacientes.test.ts`
- [X] T027 [P] [US1] Escribir el recorrido de alta en ambos tamaños, con paciente nuevo, rechazo que conserva los datos, doble pulsación, cambio de profesional y acceso caducado, tras el que el alta aparece vacía al volver a entrar, `[H1-E1] [H1-E2] [H1-E8] [H1-E9]` en `tests/e2e/reservar.spec.ts`

### Implementación de la historia 1

- [X] T028 [P] [US1] Implementar las reglas puras de RN2, RN3, RN6, RN7 y RN8 en `src/dominio/reglas-cita.ts`
- [X] T029 [P] [US1] Implementar la lectura de profesionales y servicios en `src/servidor/catalogo.ts`
- [X] T030 [P] [US1] Implementar búsqueda y creación de fichas en `src/servidor/pacientes.ts`, validando data-model.md `paciente.nombre`, data-model.md `paciente.telefono` y data-model.md `paciente.email`
- [X] T031 [US1] Implementar `crearCita` en `src/servidor/citas.ts` con la secuencia «Registrar una cita» de data-model.md, y traducir únicamente el error `23P01` de `cita_sin_solape` a `hueco_ocupado`
- [X] T032 [US1] Exponer `buscarPacientes` y `crearPaciente` en `src/acciones/pacientes.ts` y `crearCita` en `src/acciones/citas.ts`, con validación de entrada y los resultados de contracts/acciones.md
- [X] T033 [P] [US1] Crear el buscador de pacientes, que muestra nombre y teléfono, y la ficha nueva en `src/components/citas/selector-paciente.tsx`
- [X] T034 [US1] Crear el formulario con resumen de fin, duración y precio, botón desactivado durante el envío y rechazos anunciados en `src/components/citas/formulario-cita.tsx`
- [X] T035 [US1] Crear la página `/citas/nueva`, que valida los valores iniciales de la dirección, en `src/app/citas/nueva/page.tsx`, y volver tras el alta a la agenda del profesional y el día elegidos

**Control**: T023 a T027 en verde; cero solapes tras las 100 rondas.

---

## Fase 4: Historia 2 - Consultar la agenda del día (P1)

**Objetivo**: ver las horas ocupadas y libres de un profesional y empezar un alta desde un hueco.

**Prueba independiente**: preparar un día con citas conocidas y comprobar inicio y fin de cada cita y hueco.

### Pruebas de la historia 2

- [X] T036 [P] [US2] Escribir los tests de huecos, día vacío, fin de semana, estados que no ocupan y hora propuesta, incluido el caso de las 12:07, `[H2-E1] [H2-E2] [H2-E4] [H2-E5] [H2-E6]` en `tests/unidad/huecos.test.ts`
- [X] T037 [P] [US2] Escribir los tests de orden, límites del día en Madrid, citas que no ocupan tiempo y separación entre clínicas `[FR-008] [FR-009] [FR-012] [FR-019]` en `tests/integracion/agenda.test.ts`
- [X] T038 [P] [US2] Escribir el recorrido por profesionales y días, alta desde un hueco, actualización posterior y clínica cerrada en ambos tamaños `[H2-E1]` a `[H2-E6]` y `[FR-014]`, y comprobar con el reloj del navegador que un hueco deja de ser reservable al pasar su hora `[FR-027]`, en `tests/e2e/agenda.spec.ts`

### Implementación de la historia 2

- [X] T039 [P] [US2] Implementar huecos libres, siguiente hueco y hora propuesta en `src/dominio/huecos.ts`
- [X] T040 [US2] Implementar `obtenerAgenda` en `src/servidor/agenda.ts`
- [X] T041 [P] [US2] Crear el selector de profesional, fecha, día anterior, día siguiente y «Hoy» en `src/components/agenda/navegacion-agenda.tsx`
- [X] T042 [P] [US2] Crear la tarjeta de cita con texto e icono de estado en `src/components/agenda/tarjeta-cita.tsx` y la de hueco con «Reservar» en `src/components/agenda/tarjeta-hueco.tsx`
- [X] T043 [US2] Componer la columna del día, la sección «No ocupan tiempo» y el aviso de clínica cerrada, y ajustar los huecos reservables a la hora actual cada minuto y al recuperar la pestaña `[FR-027]`, en `src/components/agenda/agenda-dia.tsx`
- [X] T044 [US2] Sustituir la agenda provisional por la definitiva, con panel lateral a 1366 px y una columna a 360 px, en `src/app/agenda/page.tsx`

**Control**: las historias 1 y 2 funcionan juntas y por separado.

---

## Fase 5: Historia 3 - Registrar qué pasó con cada cita (P2)

**Objetivo**: cerrar una cita como completada, cancelada o no asistida, de forma definitiva.

**Prueba independiente**: partir de citas reservadas, aplicar cada acción y comprobar estado, hueco y rechazo
de un segundo cambio.

### Pruebas de la historia 3

- [X] T045 [P] [US3] Escribir los tests de acciones permitidas antes, justo en y después de la hora de inicio `[RN4] [FR-015] [FR-016] [H3-E4]` en `tests/unidad/estados-cita.test.ts`
- [X] T046 [P] [US3] Escribir los tests de `[H3-E1]` a `[H3-E5]`, dos cambios simultáneos, reservar mientras se cancela o completa y citas de otra clínica `[RN1] [RN4] [FR-019]`, sin interbloqueos, y comprobar que cancelar nunca produce «no asistida» y que una cita terminada sigue reservada hasta que alguien la marca `[RN5]`, en `tests/integracion/cambiar-estado.test.ts`
- [X] T047 [P] [US3] Escribir el recorrido de las tres acciones, confirmar y no confirmar, y hueco liberado en ambos tamaños `[H3-E1]` a `[H3-E6]`, y la aparición de «Completada» y «No asistida» al llegar la hora de inicio con la agenda abierta `[FR-027]`, en `tests/e2e/estados.spec.ts`

### Implementación de la historia 3

- [X] T048 [P] [US3] Implementar los cambios permitidos en `src/dominio/estados-cita.ts`
- [X] T049 [US3] Añadir `cambiarEstadoCita` a `src/servidor/citas.ts` con la secuencia «Cambiar el estado» de data-model.md, y exponerla en `src/acciones/citas.ts`
- [X] T050 [US3] Crear las acciones y su diálogo de confirmación en `src/components/agenda/acciones-cita.tsx` e integrarlos en `src/components/agenda/tarjeta-cita.tsx`, con las acciones ajustadas a la hora actual de T043 `[FR-027]`

**Control**: cada cita se cierra una sola vez y la agenda lo refleja.

---

## Fase 6: Historia 4 - Entrar con la clave de la clínica (P2)

**Objetivo**: que solo quien tiene la clave pueda ver o modificar datos. La verificación del acceso ya existe
desde la fase 2; aquí se añaden la entrada, la salida y la caducidad visible.

**Prueba independiente**: intentar ver la agenda sin clave, con una errónea y con la correcta.

### Pruebas de la historia 4

- [X] T051 [P] [US4] Escribir los tests de clave correcta e incorrecta, salida repetida y copia de la cookie inservible tras salir `[H4-E2] [H4-E3] [H4-E4]` en `tests/integracion/entrar-salir.test.ts`
- [X] T052 [P] [US4] Escribir el recorrido de entrada, error, salida, caducidad con la página abierta y vuelta atrás del navegador en ambos tamaños `[H4-E1]` a `[H4-E4]` en `tests/e2e/acceso.spec.ts`

### Implementación de la historia 4

- [X] T053 [US4] Añadir la entrada por clave y la anulación del acceso a `src/servidor/acceso.ts`, y exponer `entrar` y `salir` con la cookie definida en D7 de research.md en `src/acciones/acceso.ts`
- [X] T054 [US4] Sustituir la entrada provisional por el formulario de clave en `src/app/entrar/page.tsx` y `src/components/formulario-entrada.tsx`
- [X] T055 [US4] Añadir «Salir» a `src/components/cabecera.tsx` y retirar los datos al caducar, al recuperar la pestaña o al volver atrás en `src/components/vigilante-acceso.tsx`

**Control**: ningún dato visible sin acceso vigente.

---

## Fase 7: Historia 5 - Disponer de una clínica de demostración (P2)

**Objetivo**: cargar Clínica Eleva con una historia realista y siempre idéntica.

**Prueba independiente**: cargarla dos veces desde cero con la misma semilla y fecha y comparar todo.

### Pruebas de la historia 5

- [X] T056 [P] [US5] Escribir los tests del generador: catálogo exacto, 40 pacientes, periodos, porcentajes, citas por profesional y día, hueco diario mínimo de 60 minutos, reglas cumplidas y varias fechas de referencia, incluido un fin de semana y un cambio de hora, `[FR-022]` a `[FR-025]` en `tests/unidad/generador-demo.test.ts`
- [X] T057 [P] [US5] Escribir los tests de dos cargas idénticas, recarga tras añadir y completar citas, choque con una cita añadida, fecha y semilla conservadas, fallo sin cambios parciales y otra clínica intacta `[H5-E1]` a `[H5-E4]`, `[FR-026]`, `[SC-002]` y `[SC-007]` en `tests/integracion/carga-demo.test.ts`, usando bases temporales propias

### Implementación de la historia 5

- [X] T058 [P] [US5] Definir profesionales, servicios y nombres ficticios en `src/demo/catalogo.ts`
- [X] T059 [US5] Implementar el generador determinista, con identificadores estables y estados por cupos según D8 de research.md, y los volúmenes de FR-023 y FR-024, en `src/demo/generador.ts`
- [X] T060 [US5] Implementar la carga transaccional, que bloquea a los profesionales por orden de `id`, en `src/demo/cargar.ts`, respetando data-model.md `clinica.demo_semilla` y data-model.md `clinica.demo_fecha_referencia`
- [X] T061 [US5] Crear el comando con las opciones, validaciones, resumen y códigos de salida de [contracts/carga-demo.md](./contracts/carga-demo.md) en `scripts/demo.ts`

**Control**: la carga se puede repetir sin diferencias ni duplicados.

---

## Fase 8: Cierre

**Objetivo**: comprobar el conjunto y los criterios de éxito.

- [X] T062 [P] Probar todas las rutas y acciones sin acceso, con acceso caducado, tras salir y con datos de otra clínica `[SC-008] [FR-019]` en `tests/integracion/proteccion.test.ts` y `tests/e2e/proteccion.spec.ts`
- [X] T063 [P] Probar con axe, teclado, foco visible, ausencia de desplazamiento horizontal y tamaño de controles todas las pantallas y diálogos a 1366 y 360 px `[FR-021] [SC-006]` en `tests/e2e/accesibilidad.spec.ts`
- [X] T064 [P] Medir la agenda en menos de 2 segundos con la demostración completa `[SC-005]` en `tests/e2e/rendimiento.spec.ts`
- [X] T065 [P] Escribir en español la puesta en marcha y enlazar la guía de validación en `README.md`
- [X] T066 Revisar las pantallas frente a contracts/pantallas.md con capturas en ambos tamaños y corregir las diferencias en `src/app/globals.css` y `src/components/`
- [X] T067 Comprobar que cada RN, FR y escenario relevante de `specs/001-nucleo-agenda/spec.md` aparece en algún test de `tests/`, y añadir los que falten
- [X] T068 Ejecutar `npm run verificar`, `npm test`, `npm run test:e2e` y los nueve pasos manuales, y anotar resultados y fecha en `specs/001-nucleo-agenda/quickstart.md`
- [ ] T069 Realizar con personas de recepción las pruebas de SC-003 y SC-004 y anotar el resultado real en `specs/001-nucleo-agenda/quickstart.md`. Un agente no puede darlas por superadas

---

## Fase 9: Enmienda del canal de cancelación (RN9)

**Objetivo**: que cada cita cancelada diga por dónde se canceló, con la 001 como única dueña del dato.

**Prueba independiente**: cancelar desde la agenda, insertar canceladas por portal y por email, y comprobar el
canal guardado y la etiqueta de cada una.

- [X] T070 [P] Escribir los tests de canal y estado, valor desconocido y migración con canceladas previas `[RN9]` en `tests/integracion/esquema.test.ts`, y adaptar `insertarCita` en `tests/utilidades/clinica.ts`
- [X] T071 [P] [US3] Escribir los tests de canal guardado, ausente e invariable `[H3-E7] [H3-E8] [RN9] [FR-015]` en `tests/integracion/cambiar-estado.test.ts` y `tests/e2e/estados.spec.ts`
- [X] T072 [P] [US2] Escribir los tests del canal y la etiqueta en la agenda `[H2-E7] [FR-012]` en `tests/integracion/agenda.test.ts` y `tests/e2e/agenda.spec.ts`
- [X] T073 [P] [US5] Escribir los tests del canal de la demostración y de que la historia de la semilla no cambia `[FR-023] [FR-025]` en `tests/integracion/carga-demo.test.ts` y `tests/unidad/generador-demo.test.ts`
- [X] T074 Crear `db/migraciones/004_canal_cancelacion.sql` y el tipo `CanalCancelacion` en `src/dominio/tipos.ts`
- [X] T075 [US3] Guardar el canal al cancelar en `src/servidor/citas.ts`
- [X] T076 [US2] Devolver el canal en `src/servidor/agenda.ts` y mostrar la etiqueta en `src/components/agenda/tarjeta-cita.tsx`
- [X] T077 [US5] Asignar el canal en `src/demo/cargar.ts`, sin tocar `src/demo/generador.ts`
- [X] T078 Ejecutar `npm run verificar`, `npm test` y `npm run test:e2e`, y anotar resultados en `specs/001-nucleo-agenda/quickstart.md`

**Control**: ninguna cancelada sin canal y ninguna cifra de la demostración distinta.

---

## Dependencias y orden

```text
T001 → Preparación → Base común ─┬─ US1 ─┬─ US2 ── US3 ─┐
                                 ├─ US4 ─┤              ├─ Cierre
                                 └─ US5 ─┴──────────────┘
```

- **Preparación**: T001 → T002 → T003 a T007 en paralelo → T008 → T009.
- **Base común**: T010 a T013 → T014 → T015. T017 → T018; T014, T016 y T019 → T020 → T021 → T022.
- **US1, US4 y US5** solo dependen de la base común y pueden avanzar a la vez.
- **US2** se puede consultar sin US1; el recorrido de alta desde un hueco (T038) necesita T035.
- **US3** añade código a archivos de US1 (T031, T032) y de US2 (T042), por lo que va después de ambas.
- **Cierre**: T062 a T065 cuando estén las cinco historias; después T066, T067, T068 y T069.
- **Enmienda RN9**: T070 a T073 → T074 → T075 a T077 → T078. No depende de T069.

Dentro de cada historia: pruebas que fallan, reglas puras, servidor, acciones y, por último, pantallas.

## Ejemplos de trabajo en paralelo

| Momento | Tareas simultáneas |
|---|---|
| Preparación | T003, T004, T005, T006 y T007 |
| Base común, tras T010 | T011, T012, T013, T016 y T017 |
| US1, pruebas | T023, T024, T025, T026 y T027 |
| US1, código | T028, T029 y T030; T033 cuando exista T032 |
| US2, pruebas | T036, T037 y T038 |
| US2, código | T039, T041 y T042 |
| US3, pruebas | T045, T046 y T047 |
| US4, pruebas | T051 y T052 |
| US5 | T056 y T057; después, T058 |
| Entre historias | US1, US4 y US5, con una persona o agente en cada una |

Escribir código en paralelo no obliga a ejecutar a la vez las pruebas de simultaneidad ni de rendimiento:
T025, T046 y T064 deben medirse sin otra carga en el equipo.

## Estrategia de entrega

1. **MVP técnico: US1.** Demuestra la promesa básica, reservar sin solapes. El acceso lo crean las
   utilidades de prueba, así que todavía no es utilizable por recepción.
2. **Primera versión que se puede enseñar: US1, US2, US4 y US5.** Recepción entra, consulta y reserva con
   los datos de Clínica Eleva.
3. **Feature completa: US3 y cierre.** Añade el cierre de citas y la comprobación de todos los criterios.

Conviene hacer un commit por tarea o grupo pequeño y detenerse en cada control. No se integra en `main`
hasta que se cumplan las condiciones de merge de la constitución.
