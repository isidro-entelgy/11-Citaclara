# Revisión cruzada de specs: solapamientos entre 001, 002, 003 y 004

**Fecha de la revisión**: 2026-12-23

**Alcance**: solo specs (`spec.md`). No se han revisado planes, modelos de datos ni código.

**Qué no hace este informe**: no modifica ninguna spec. Cada propuesta de resolución DEBE acordarla el
propietario de la spec afectada (constitución, «Flujo de trabajo»), y las cifras de política, como los
plazos, las decide producto (Sara).

## Fuentes leídas

Cada spec se ha leído por su commit, con `git show REF:RUTA`, sin checkout:

| Spec | Rama | Commit (punta) | Ruta |
|---|---|---|---|
| 001 Núcleo de agenda | `main` | `9ed37a8` | `specs/001-nucleo-agenda/spec.md` |
| 002 Portal del paciente | `002-portal-paciente` | `3058305` | `specs/002-portal-paciente/spec.md` |
| 003 Recordatorios de cita | `003-recordatorios-cita` | `3153b23` | `specs/003-recordatorios-cita/spec.md` |
| 004 Panel de analítica | `004-analitica-clinica` | `23e0bd9` | `specs/004-analitica-clinica/spec.md` |

También se han usado `main:.specify/memory/constitution.md` y `specs/MAPA.md` de cada rama.

**Avisos sobre las fuentes**

- Las ramas reales no se llaman como en el encargo (`002-portal-del-paciente`, `003-recordatorios`,
  `004-panel-analitica`). Se han usado las que existen y contienen cada spec. Las ramas `main-portal`,
  `main-recordatorios` y `main-analitica` apuntan al mismo commit que `main` y no contienen las specs
  nuevas.
- **La 003 tiene cambios sin commitear en su worktree** (`citaclara-recordatorios`): `spec.md` y
  `checklists/requirements.md` están modificados. Este informe analiza la versión commiteada. El diff
  sin commitear resolvería en parte los solapamientos S7 y S9; se señala en cada uno.
- Los tres worktrees tienen `plan.md`, `data-model.md`, `research.md`, `quickstart.md` y `contracts/`
  sin commitear. No se han leído.

## Resumen

| # | Solapamiento | Specs | Gravedad | Propietario propuesto |
|---|---|---|---|---|
| S1 | Dos plazos distintos para que el paciente cancele la misma cita | 002, 003 | Alta | 002 (valor: Sara) |
| S2 | Dos atributos incompatibles para el origen de una cancelación | 001, 002, 003 | Alta | 001 |
| S3 | Tres features escriben la misma transición reservada → cancelada | 001, 002, 003 | Alta | 001 |
| S4 | Dos accesos de paciente con modelos de seguridad distintos, contra FR-018 de la 001 | 001, 002, 003 | Alta | 002, con cambio en 001 |
| S5 | La «ocupación» de la 004 contradice qué «ocupa tiempo» en la 001 | 001, 004 | Alta | 001 el término, 004 la métrica |
| S6 | Dos definiciones de tasa de no asistencia | 001, 003, 004 | Media | 004 |
| S7 | Registro de los textos al paciente: tú y usted | 002, 003 | Media | 002 |
| S8 | Dos envíos de email al paciente sin un canal común | 002, 003 | Media | 003 |
| S9 | La 003 cambia los datos de demostración de la 001 | 001, 002, 003, 004 | Media | 001 |
| S10 | Tres features cambian la agenda de recepción | 001, 002, 003, 004 | Media | 001 |
| S11 | Métricas de éxito que nadie calcula | 002, 003, 004 | Baja | 004 |
| S12 | «24 horas» y cambio de hora sin una definición común | 001, 002, 003, 004 | Baja | 001 |
| S13 | Las tres ramas añaden su fila en el mismo punto de `MAPA.md` | 002, 003, 004 | Baja | Tronco |
| S14 | La 003 promete decir «dónde» es la cita, pero la clínica no tiene dirección | 001, 003 | Baja | 001 |

---

## S1. Dos plazos distintos para que el paciente cancele la misma cita

**Specs**: 002, 003.

**Citas**

- 002 (`002-portal-paciente`), RP2: «el paciente solo DEBE poder cancelar una cita reservada si su
  inicio está a 24 horas o más del momento de confirmar. […] Fuera de ese plazo solo puede cancelarla
  recepción.»
- 003 (`003-recordatorios-cita`), RN-R4: «el paciente puede cancelar desde el email hasta 2 horas antes
  del inicio de la cita».

**Por qué chocarán**

- **En la spec**: la misma persona y la misma cita tienen dos políticas según el canal, y las dos specs
  están en borrador sin conocer la otra. La 002 afirma que fuera de 24 horas «solo puede cancelarla
  recepción», y la 003 lo contradice.
- **En producción**, con los datos de ejemplo de la 002: la cita de Adrián del miércoles 23 de
  diciembre de 2026 a las 16:00 entra en la ventana de la ejecución del martes 22 a las 8:00 (RN-R3),
  así que recibe un recordatorio. El martes a las 17:00, el portal le dice que llame a la clínica
  (002, historia 2, escenario 4), mientras el enlace del email le deja cancelar hasta el miércoles a
  las 14:00. El paciente recibe dos respuestas contradictorias del mismo producto.
- **En el código**: dos comprobaciones de plazo separadas, en dos rutas, sobre la misma transición.

**Resolución propuesta**

- Un único concepto, «plazo de cancelación del paciente», con un solo propietario: **la 002**, que
  pasa a ser la dueña de todas las acciones del paciente, desde cualquier canal.
- El valor lo decide Sara. Una política única puede ser cualquiera de las dos cifras: 24 horas protege
  más el hueco y 2 horas evita más no asistencias. Si de verdad se quieren dos plazos, la 002 DEBE
  declararlos los dos, con su motivo.
- La 003 sustituye RN-R4 por una referencia a la regla de la 002 y conserva solo lo que es suyo: el
  momento límite que se muestra en el email (FR-008).

---

## S2. Dos atributos incompatibles para el origen de una cancelación

**Specs**: 001 (entidad Cita), 002, 003.

**Citas**

- 001 (`main`), Entidades: «**Cita**: […] Tiene inicio, fin y estado: reservada, completada, cancelada
  o no asistida.» No tiene origen de la cancelación.
- 002 (`002-portal-paciente`), Entidades: «**Cita** *(de la 001)*: si está cancelada, suma dónde se
  canceló: desde el portal o en recepción.» FR-008: «El texto de una cancelada dice dónde se canceló,
  no quién lo decidió.» FR-015: «Las cancelaciones anteriores a esta feature […] cuentan como "en la
  clínica".»
- 003 (`003-recordatorios-cita`), Entidades: «**Cita** (de la 001): añade quién la canceló (recepción
  o paciente desde el email) cuando está cancelada.» FR-016: «La agenda DEBE distinguir las citas
  canceladas por el paciente desde el email de las canceladas por recepción.»

**Por qué chocarán**

- **En la spec**: la 002 modela el *canal* («dónde») y prohíbe hablar de *quién*. La 003 modela el
  *actor* («quién»). Cada una tiene dos valores y ninguna contempla el canal de la otra.
- **En producción**: una cita cancelada desde el email no tiene texto en el portal. FR-008 de la 002
  solo ofrece «Cancelada por ti desde el portal» o «Cancelada en la clínica», y por la regla de FR-015
  acabaría como «Cancelada en la clínica», que es falso. En la agenda, la 002 pide «Cancelada por el
  paciente» (RP4) y la 003 pide distinguir «desde el email», con dos marcas distintas para lo mismo.
- **En el código**: dos migraciones sobre la tabla de citas, que añaden dos columnas o un mismo enum
  con valores distintos, y dos valores por defecto para el histórico.

**Resolución propuesta**

- **La 001 es la propietaria** del atributo, porque es la dueña de la entidad Cita y de RN4. Se
  propone un solo atributo, «canal de cancelación», con los valores *recepción*, *portal* y *email*. El
  histórico y la demostración toman *recepción*.
- Las etiquetas que ve cada audiencia las fija cada consumidor sobre ese atributo: la 002 los textos
  al paciente, incluido uno para *email*, y la 001 la etiqueta de la agenda, que debe ser la misma
  para *portal* y *email* salvo que se decida otra cosa.
- La 002 y la 003 dejan de definir el atributo y lo referencian.

---

## S3. Tres features escriben la misma transición reservada → cancelada

**Specs**: 001, 002, 003.

**Citas**

- 001 (`main`), FR-015: «Recepción DEBE poder cancelar cualquier cita reservada.» RN4: «toda cita nace
  reservada y solo puede pasar de reservada a completada, cancelada o no asistida. Estos tres estados
  son definitivos». Casos límite: «Dos cambios de estado simultáneos sobre la misma cita: solo se
  aplica uno».
- 002 (`002-portal-paciente`), Casos límite: «Paciente y recepción cancelan a la vez: solo se aplica un
  cambio». SC-004: «100 rondas en las que paciente y recepción cancelan la misma cita a la vez, y en
  100 en las que el paciente cancela mientras recepción reserva el mismo hueco».
- 003 (`003-recordatorios-cita`), FR-014: «la cita pasa a cancelada y su intervalo queda libre, con
  las mismas garantías que una cancelación de recepción (RN1 y RN4 de la 001).» Historia 2, escenario
  7: «el paciente confirma la cancelación a la vez que recepción cambia el estado de la misma cita».

**Por qué chocarán**

- **En la spec**: tres autores de la misma escritura, y cada uno define su propia prueba de
  concurrencia por parejas (recepción–portal y recepción–email). Nadie cubre portal–email a la vez ni
  las tres a la vez.
- **Contra la constitución**: el principio III exige que «toda feature que escriba en la agenda DEBE
  incluir pruebas que intenten provocar un solape». La 002 la tiene (SC-004, cancelar mientras se
  reserva), pero la 003 no: no tiene ningún criterio de cancelar desde el email mientras recepción
  reserva el mismo hueco.
- **En el código**: si cada feature implementa su propia actualización de estado, la garantía de RN4
  queda en tres sitios. Basta con que uno no compruebe `estado = reservada` en la misma operación para
  que se pisen.

**Resolución propuesta**

- **La 001 es la propietaria** de la transición: una única operación «cancelar cita» con la garantía
  de concurrencia, que recibe el canal (S2). La 002 y la 003 la invocan, y solo añaden su comprobación
  de plazo (S1) y de identidad (S4).
- La prueba de concurrencia entre todos los canales se define una vez, en la 001. La 003 DEBE añadir
  la prueba de solape del principio III, o heredarla explícitamente de la 001.

---

## S4. Dos accesos de paciente con modelos de seguridad distintos, contra FR-018 de la 001

**Specs**: 001, 002, 003.

**Citas**

- 001 (`main`), FR-018: «El sistema DEBE exigir la clave de la clínica para ver o modificar cualquier
  dato, y no mostrar ninguno sin ella.» SC-008: «Sin la clave correcta, cero datos de la clínica quedan
  accesibles.» Entidades: «Paciente […] no tiene acceso al producto.» Supuestos: «Acceso simplificado
  (deuda consciente) […] Debe revisarse en una spec propia antes de ampliar el acceso.»
- 002 (`002-portal-paciente`), RP1: «escribe su email […] y recibe en él un código de un solo uso».
  FR-005: «caducar a los 30 días». FR-006: límite de intentos. FR-003: acceso a todas las fichas que
  comparten email. Dependencias: «cambia el supuesto de que el paciente no tiene acceso».
- 003 (`003-recordatorios-cita`), FR-012: «Al abrir el enlace, el paciente DEBE ver los datos de su
  cita y su estado sin necesitar la clave de la clínica». Supuestos, «Validez del enlace»: «sigue
  mostrando el estado de la cita mientras exista». RN-R6: enlace que no se pueda deducir. El bloque
  «Depende de» no menciona que cambia FR-018 de la 001.

**Por qué chocarán**

- **En la spec**: la 001 pide revisar el acceso en una spec propia antes de ampliarlo, y lo amplían
  dos specs a la vez sin conocerse. La 002 declara el cambio, y la 003 no. Las dos contradicen FR-018 y
  SC-008 de la 001, que siguen vigentes tal como están escritas.
- **Modelos incompatibles**: la 002 exige probar el control del email (código de 10 minutos, límite de
  intentos, mensajes que no revelan si el email existe). La 003 da acceso a quien tenga el enlace,
  sin caducidad para ver la cita. Un email reenviado o un enlace en el historial del navegador da
  acceso indefinido a los datos de esa cita, algo que el portal sí protege.
- **Alcance distinto**: con un email compartido por una familia, la 002 enseña las citas de todas las
  fichas y la 003 solo la de su enlace. Es coherente, pero nadie ha decidido que deba ser así.
- **En el código**: tres comprobaciones de autorización (clave de clínica, sesión de paciente y token
  de cita) sin un punto común. Con SC-008 de la 001 tal como está, un test de la 001 que compruebe
  «cero datos sin clave» fallará en cuanto se integre la 003.

**Resolución propuesta**

- **La 002 es la propietaria** de la identidad y el acceso del paciente: es la «spec propia» que pide
  la 001. Debe definir los dos tipos de credencial, la sesión por código y el enlace de una sola cita,
  con caducidad, alcance y protección contra abuso. La 003 se limita a emitir y usar el enlace según
  esa definición.
- **La 001** reformula FR-018, SC-008 y la entidad Paciente: «la clave de la clínica protege los datos
  de recepción; los accesos de paciente son los que define la 002». Este cambio debe acordarse con su
  propietario.
- Decisión pendiente para la 002: si el enlace del recordatorio debe caducar también para ver la cita,
  por ejemplo al terminar la cita.

---

## S5. La «ocupación» de la 004 contradice qué «ocupa tiempo» en la 001

**Specs**: 001, 004.

**Citas**

- 001 (`main`), RN1: «Las citas canceladas y no asistidas no ocupan tiempo.» Historia 3, escenario 3:
  «queda no asistida y deja de ocupar tiempo.» FR-012: «Las citas canceladas y no asistidas DEBEN
  seguir visibles en su día, diferenciadas y sin ocupar tiempo.»
- 004 (`004-analitica-clinica`), FR-011: «los minutos ocupados son la duración de las citas
  completadas y no asistidas.» Aclaración: «¿qué citas cuentan como tiempo ocupado de su horario? → A:
  Las completadas y las no asistidas». Historia 4: «María 36,5 % (9.645 de 26.400 minutos)», es decir,
  8.265 completados más 1.380 no asistidos.

**Por qué chocarán**

- **En la spec**: «ocupado» significa dos cosas opuestas. Para la 001, una no asistida no ocupa
  tiempo. Para la 004, sí lo ocupa. La 004 dice que no cambia ninguna regla de la 001, pero redefine
  uno de sus términos.
- **En producción**: como la no asistida libera su intervalo según la 001, recepción puede reservar
  otra cita encima. Ejemplo: una primera visita de 60 minutos a las 10:00 se marca no asistida a las
  10:05, y recepción reserva a las 10:15 una sesión de 45 minutos para otro paciente. Si esa sesión se
  completa, la 004 cuenta en el mismo intervalo los 60 minutos de la no asistida y los 45 de la
  completada. La ocupación queda inflada, y en un día cargado podría pasar del 100 %.
- **En el código**: quien reutilice la consulta de huecos ocupados de la agenda para calcular la
  ocupación obtendrá cifras distintas de las de la 004, y viceversa.

**Resolución propuesta**

- **La 001 es la propietaria** del término «ocupar tiempo» en la agenda.
- **La 004 es la propietaria** de la métrica, pero DEBE darle otro nombre, como «tiempo reservado» o
  «tiempo comprometido», o bien definirla como el tiempo efectivamente ocupado, sin solapes. También
  DEBE decir qué pasa con los minutos que una no asistida comparte con otra cita posterior. Lo más
  simple es contar solo los minutos no solapados.
- Hay que añadir a la 004 un caso límite con este escenario y su cifra esperada.

---

## S6. Dos definiciones de tasa de no asistencia

**Specs**: 001, 003, 004.

**Citas**

- 001 (`main`), FR-023: «entre el 9 % y el 11 % no asistidas, entre el 7 % y el 9 % canceladas».
  Supuestos: «"~10 %" y "~8 %" se fijan con un margen de ±1 punto sobre el total de citas de las 8
  semanas.» Es decir, no asistidas ÷ todas las citas.
- 004 (`004-analitica-clinica`), FR-008: «no asistidas ÷ (completadas + no asistidas). Las citas
  canceladas […] no entran ni en el numerador ni en el denominador.» Historia 2: «clínica 10,9 % (75 de
  690)».
- 003 (`003-recordatorios-cita`), SC-007: «la tasa de no asistencia de las citas con recordatorio es
  menor que la de las 8 semanas anteriores, que en los datos de demostración está entre el 9 % y el
  11 %.»

**Por qué chocarán**

- **En la spec**: con la carga de referencia, la tasa es del 10,0 % según la 001 (75 de 750) y del
  10,9 % según la 004 (75 de 690). Las dos caen en el 9–11 % por casualidad. La 003 cita la cifra de la
  001 sin decir qué fórmula usa.
- **En los datos**: la garantía de la 001 no acota la métrica de la 004. Una demostración válida, con
  un 11 % de no asistidas y un 7 % de canceladas, da 11 ÷ 93 = 11,8 % en el panel, fuera del rango que
  cita la 003.
- **En producción**: SC-007 de la 003 se medirá con la fórmula de quien lo implemente. Las cancelaciones
  desde el email que la 003 quiere provocar salen del denominador en la 004, pero no en la 001, así que
  cada fórmula dará un efecto distinto del recordatorio.

**Resolución propuesta**

- **La 004 es la propietaria** de la definición de «tasa de no asistencia» como métrica de producto.
- La 001 deja claro que su porcentaje es un parámetro del generador de demostración («proporción de
  no asistidas sobre el total generado»), no la métrica.
- La 003 reescribe SC-007 con la fórmula de FR-008 de la 004 y una cifra de partida calculada con
  ella.

---

## S7. Registro de los textos al paciente: tú y usted

**Specs**: 002, 003.

**Citas**

- 002 (`002-portal-paciente`), FR-018: «Todos los textos del portal y del email con el código DEBEN
  tratar al paciente de tú.»
- 003 (`003-recordatorios-cita`, commit `3153b23`), FR-008: «(por ejemplo, "puede cancelar hasta el
  martes, 22 de diciembre de 2026, 14:30")».

**Por qué chocarán**: el mismo paciente recibe dos emails del mismo producto, uno de tú y otro de
usted. Ninguna spec define el registro de forma general, porque la 002 lo limita a «del portal».

**Estado en el worktree**: el diff sin commitear de la 003 cambia el ejemplo a «puedes cancelarla».
Esto resuelve el síntoma, pero no la propiedad de la regla, y no está en la rama.

**Resolución propuesta**: **la 002 es la propietaria** del registro para todo texto dirigido al
paciente, sea cual sea el canal. Su FR-018 pasa a decir «todos los textos dirigidos al paciente», y la
003 lo referencia. Hay que commitear el cambio de la 003.

---

## S8. Dos envíos de email al paciente sin un canal común

**Specs**: 002, 003.

**Citas**

- 002 (`002-portal-paciente`), Dependencias: «la feature depende de un servicio que entregue el email
  con el código en menos de 1 minuto.»
- 003 (`003-recordatorios-cita`), FR-010: «Si no hay servidor de correo configurado, el sistema DEBE
  guardar cada recordatorio como un fichero […] (`.eml`) en `datos/salida-correo/`». FR-011: el mismo
  contenido en modo simulado y en envío real.
- 002 (`002-portal-paciente`), Fuera de alcance: «Recordatorios de citas, que tienen su propia spec, y
  el envío del enlace al portal dentro de ellos.»

**Por qué chocarán**

- **En la spec**: la 002 no dice qué pasa sin servidor de correo. Sin el modo simulado de la 003, el
  código de acceso no se puede probar ni demostrar, y eso choca con el principio V.
- **En el código**: dos clientes de correo o dos configuraciones de SMTP. Además, los ficheros del
  código de acceso caerían en el mismo `datos/salida-correo/`, quizá sin convención de nombres común.
- **En producto**: el paciente tiene dos páginas distintas, la del portal y la del enlace, con dos
  vocabularios de estado. La 002 excluye expresamente enlazarlas.

**Resolución propuesta**

- **La 003 es la propietaria** del canal de email saliente: envío real, modo simulado, carpeta y nombre
  de los ficheros. La 002 lo usa para el código de acceso.
- **La 002** es la dueña de los textos de estado que ve el paciente (FR-008) y la 003 los reutiliza
  en la página del enlace.
- Decisión de producto pendiente: si el recordatorio enlaza al portal. Hoy está excluido en la 002 y
  resolvería parte de S4.

---

## S9. La 003 cambia los datos de demostración de la 001

**Specs**: 001, 002, 003, 004.

**Citas**

- 001 (`main`), FR-022: «40 pacientes ficticios con nombre, teléfono y email». FR-025: «La carga desde
  cero con la misma semilla y la misma fecha de referencia DEBE producir exactamente los mismos
  datos.»
- 003 (`003-recordatorios-cita`, commit `3153b23`), FR-018: «Todos los pacientes de demostración DEBEN
  tener email, salvo al menos uno con citas reservadas en las 2 semanas siguientes».
- 002 (`002-portal-paciente`), Supuestos: «En la demostración, las 40 fichas tienen email.» Historia 1:
  datos de Adrián y Rocío sacados de la semilla.
- 004 (`004-analitica-clinica`): todas sus cifras de referencia salen de la misma carga.

**Por qué chocarán**: la 003 escribe en un dato del que la 001 es propietaria. Si se implementa,
cambia la historia de la semilla `eleva`: la 002 dejaría de cumplir su supuesto. Además, cualquier
cambio en el generador para quitar un email puede alterar la secuencia aleatoria y romper todas las
cifras de la 002 y la 004.

**Estado en el worktree**: el diff sin commitear de la 003 cambia FR-018 a «La 003 NO DEBE cambiar los
datos de demostración de la 001 […] El caso "sin email" se demuestra con una ficha creada sin email
durante el alta de una cita». Esto resuelve el choque, pero no está en la rama.

**Resolución propuesta**: **la 001 es la propietaria** única de la demostración. Hay que commitear el
cambio de la 003. Cualquier dato de demostración nuevo que pida una feature se pide a la 001.

---

## S10. Tres features cambian la agenda de recepción

**Specs**: 001, 002, 003, 004.

**Citas**

- 001 (`main`), FR-012: «Las citas canceladas y no asistidas DEBEN seguir visibles en su día,
  diferenciadas y sin ocupar tiempo.»
- 002 (`002-portal-paciente`), RP4: «aparece en la agenda de recepción como "Cancelada por el
  paciente"». FR-020: dirección del portal y QR «solo tras entrar con la clave de la clínica».
- 003 (`003-recordatorios-cita`), FR-016: «La agenda DEBE distinguir las citas canceladas por el
  paciente desde el email».
- 004 (`004-analitica-clinica`), FR-003: «Desde la agenda DEBE poder llegarse al panel». Al principio:
  «Esta spec no cambia ninguna regla de la 001.»

**Por qué chocarán**: la 001 es la dueña de la pantalla de agenda y tres ramas le añaden cosas: dos
marcas de cancelación (S2), un acceso al QR y un enlace al panel. Solo la 002 declara que debe
acordarlo con el propietario de la 001. En el código, las tres ramas tocarán los mismos componentes
de la agenda y de su navegación, y habrá conflictos al integrarlas. Tampoco hay una decisión sobre
dónde va cada elemento.

**Resolución propuesta**: **la 001 es la propietaria** de la agenda y de su navegación. Debe recoger
en un solo cambio la marca de cancelación (una sola, S2), el acceso al portal y QR, y el enlace al
panel. Las otras specs referencian ese cambio en lugar de describir la pantalla.

---

## S11. Métricas de éxito que nadie calcula

**Specs**: 002, 003, 004.

**Citas**

- 002 (`002-portal-paciente`), SC-003: «al menos la mitad de las cancelaciones hechas dentro de plazo se
  hacen desde el portal.»
- 003 (`003-recordatorios-cita`), SC-007: tasa de no asistencia de las citas con recordatorio frente a
  las 8 semanas anteriores.
- 004 (`004-analitica-clinica`), Supuestos: «no hay selector de fechas, comparativas, filtros ni
  exportación.» RA4: «Esta feature no crea, modifica ni borra ningún dato».

**Por qué chocarán**: la 002 y la 003 fijan criterios de éxito que necesitan cifras que ningún panel
ofrece: cancelaciones por canal, y no asistencia de las citas con recordatorio frente a las que no lo
tuvieron. La 004 descarta expresamente las comparativas. «Dentro de plazo», en SC-003 de la 002,
depende además de S1. Sin un dueño, nadie podrá decir si se cumplen.

**Resolución propuesta**: **la 004 es la propietaria** de toda métrica de producto. O amplía su
alcance con estas dos cifras, o se dejan explícitamente como mediciones manuales del equipo, con la
fórmula escrita en la spec que las cita.

---

## S12. «24 horas» y cambio de hora sin una definición común

**Specs**: 001, 002, 003, 004.

**Citas**

- 001 (`main`), Supuestos: «todas las clínicas usan la hora peninsular española.» Casos límite: «la
  duración real de cada cita se mantiene».
- 002 (`002-portal-paciente`), RP2: «si su inicio está a 24 horas o más del momento de confirmar».
- 003 (`003-recordatorios-cita`), RN-R3: «entre 24 horas (incluidas) y 48 horas (excluidas)». Casos
  límite: «la ventana se calcula con la hora oficial de la clínica».
- 004 (`004-analitica-clinica`), RA1: «los 56 días anteriores al día de la consulta […] en hora de
  Madrid».

**Por qué chocarán**: el fin de semana de cambio de hora, «24 horas» puede significar 24 horas reales
o «la misma hora de reloj del día siguiente», y cada feature puede elegir una cosa distinta. En la 003,
una ejecución diaria a hora fija con ventanas de 24 horas reales deja una hora sin cubrir o cubierta
dos veces. RN-R2 evita el duplicado, pero no el hueco.

**Resolución propuesta**: **la 001 es la propietaria** de la definición de tiempo. Debe añadir un
supuesto que diga si los plazos en horas son reales o de reloj, y las demás lo referencian.

---

## S13. Las tres ramas añaden su fila en el mismo punto de `MAPA.md`

**Specs**: 002, 003, 004.

**Citas**: en las tres ramas, `specs/MAPA.md` añade una fila justo después de la de la 001. Por ejemplo,
en `002-portal-paciente`: «| [002-portal-paciente](./002-portal-paciente/spec.md) | Isidro Bellón |
Borrador |». En `main` solo figura la 001.

**Por qué chocarán**: la segunda y la tercera rama que se integren tendrán un conflicto de texto en la
misma línea. Además, mientras no estén en el tronco, las specs 002 a 004 no figuran en el mapa del
tronco, y la constitución exige que cada spec tenga un propietario registrado allí.

**Resolución propuesta**: el tronco es el dueño de `MAPA.md`. Hay que registrar ya en `main` las filas
de las tres specs en borrador, para que el mapa del tronco sea la fuente de verdad, y quitar la edición
de cada rama al integrarla.

---

## S14. La 003 promete decir «dónde» es la cita, pero la clínica no tiene dirección

**Specs**: 001, 003.

**Citas**

- 003 (`003-recordatorios-cita`), Historia 1: «El email dice con quién, qué, cuándo y dónde es la
  cita.» FR-007 solo pide el nombre de la clínica.
- 001 (`main`), Entidades: «**Clínica**: […] Tiene nombre y clave de panel.»
- 002 (`002-portal-paciente`), Supuestos: «la clínica no tiene teléfono en los datos de la 001».

**Por qué chocarán**: si «dónde» se entiende como una dirección, alguien la añadirá a la entidad
Clínica desde la 003, y la entidad es de la 001. Además, la 002 y la 003 piden «contactar» o «llamar»
a la clínica sin un teléfono que mostrar.

**Resolución propuesta**: **la 001 es la propietaria** de la entidad Clínica. O la 003 aclara que
«dónde» es el nombre de la clínica, o se pide a la 001 añadir dirección y teléfono. Esto último
resolvería también el supuesto de la 002.

---

## Coincidencias que conviene conservar

Hay puntos en los que las specs ya coinciden, aunque no los definan en un solo sitio. Conviene que el
propietario los fije para que no diverjan:

- Ni la 002 ni la 003 avisan a recepción de una cancelación más allá de la agenda, ni envían
  confirmaciones al paciente (002, «Sin notificaciones de vuelta»; 003, RN-R4).
- La cita pasada sin marcar sigue reservada: la 001 lo define, la 002 la muestra como «Pendiente de
  registrar por la clínica», la 003 no la recuerda y la 004 la excluye y la cuenta. Las cuatro son
  coherentes, y la 001 es la propietaria.
- Las fichas sin email no tienen portal (002) ni recordatorio (003).
- Las cifras de la carga de referencia coinciden entre la 002 y la 004: 750 citas, con 615
  completadas, 75 no asistidas y 60 canceladas.

## Propietario de cada concepto

| Concepto | Propietario | Specs que lo usan |
|---|---|---|
| Estados de la cita y transición a cancelada (operación única) | 001 | 002, 003, 004 |
| Canal de cancelación (atributo de la cita) | 001 | 002, 003, 004 |
| «Ocupar tiempo» en la agenda | 001 | 004 |
| Pantalla de agenda y su navegación | 001 | 002, 003, 004 |
| Datos de demostración | 001 | 002, 003, 004 |
| Entidad Clínica (dirección, teléfono) | 001 | 002, 003 |
| Definición de tiempo y plazos en horas | 001 | 002, 003, 004 |
| Identidad y acceso del paciente (código y enlace) | 002, con cambio en FR-018 de la 001 | 003 |
| Plazo de cancelación del paciente | 002 (valor: Sara) | 003 |
| Textos y registro (tú) dirigidos al paciente | 002 | 003 |
| Canal de email saliente y modo simulado | 003 | 002 |
| Métricas de producto (no asistencia, ocupación, ingresos, éxito) | 004 | 001, 002, 003 |
| `specs/MAPA.md` | Tronco | 002, 003, 004 |

## Orden sugerido

1. Antes de cualquier implementación: S1, S2, S3 y S4, porque tocan la escritura sobre la cita y el
   acceso, y su arreglo cambia la 001.
2. Antes de aprobar la 004: S5 y S6.
3. Commitear los cambios pendientes de la 003, que cierran S7 y S9.
4. El resto puede resolverse al aprobar cada spec.
