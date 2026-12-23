# Especificación de feature: Núcleo de agenda

**Rama**: `001-nucleo-agenda`

**Creada**: 2026-12-22

**Estado**: Aprobada el 2026-12-22. Enmienda del 2026-12-23 (RN9, canal de cancelación) aprobada
el 2026-12-23

**Petición original**: «Núcleo de agenda de CitaClara para clínicas pequeñas (2-5 profesionales): la
recepción gestiona la agenda y los pacientes solo existen como fichas. Incluye clínica,
profesionales, servicios, pacientes y citas; la garantía de no solape; la agenda del día por
profesional; el alta de citas y su cierre como completada, cancelada o no asistida; el acceso con
clave de clínica; y los datos de demostración de Clínica Eleva.»

## Clarifications

### Session 2026-12-22

- Q: ¿A qué horas puede empezar una cita: en cualquier minuto o solo cada cierto intervalo fijo? → A: Cada 15 minutos (en punto, y cuarto, y media y menos cuarto).
- Q: Si recepción se equivoca al marcar una cita, ¿debe poder corregirlo? → A: No; se pide confirmación antes de marcar y el estado es definitivo.
- Q: ¿Debe impedirse que un mismo paciente tenga dos citas a la vez con profesionales distintos? → A: No; se permite sin aviso, porque la regla solo protege al profesional.
- Q: Después de entrar con la clave, ¿cuánto tiempo sigue abierto el acceso antes de volver a pedirla? → A: 12 horas desde que se entra, con una opción «Salir» visible.
- Q: Si se carga la demostración cuando Clínica Eleva ya tiene datos, ¿qué pasa con lo que ya hay? → A: Se conserva lo añadido y solo se completa lo que falte.

### Session 2026-12-23

Enmienda para resolver el solapamiento S2 de la
[revisión cruzada](../000-revision-cruzada-jul2026.md): la 002 y la 003 añadían a la cita dos datos
incompatibles sobre el origen de una cancelación.

- Q: ¿Qué spec define el origen de una cancelación y con qué valores? → A: La 001, con un solo dato, el
  canal de cancelación: recepción, portal o email (RN9). La 002 y la 003 remiten a esta regla.
- Q: ¿El canal dice quién decidió cancelar? → A: No, solo por dónde se canceló. Si el paciente llama y
  cancela recepción, el canal es recepción.
- Q: ¿Cómo ve recepción en la agenda cada canal? → A: «Cancelada» si es recepción y «Cancelada por el
  paciente» si es portal o email, sin distinguir entre estos dos.
- Q: ¿Qué canal tienen las citas ya canceladas y las de la demostración? → A: Recepción.

## Escenarios de usuario y pruebas *(obligatorio)*

### Historia 1 - Reservar una cita sin solapes (Prioridad: P1)

Un paciente llama o está en el mostrador. Recepción elige profesional, servicio, paciente, día y
hora, y registra la cita. La hora de fin sale de la duración del servicio. Si el profesional ya está
ocupado en algún momento de ese intervalo, la cita no se registra y recepción sabe por qué.

**Por qué esta prioridad**: evitar el solape es la promesa básica del producto (constitución,
principio III).

**Prueba independiente**: con un profesional, un servicio y un paciente ya cargados, registrar una
cita e intentar después otras que la pisen, una a una y a la vez.

**Escenarios de aceptación**:

1. **Dado** que María está libre mañana de 10:00 a 11:00, **cuando** recepción le reserva a las
   10:00 una sesión de fisioterapia de 45 minutos, **entonces** la cita queda reservada de 10:00 a
   10:45.
2. **Dado** que María tiene una cita reservada de 10:00 a 10:45, **cuando** recepción intenta
   reservarle otra a las 10:30, **entonces** la cita no se registra, un mensaje indica que María ya
   está ocupada a esa hora y se conservan los datos introducidos.
3. **Dado** que María tiene una cita de 10:00 a 10:45, **cuando** recepción le reserva otra a las
   10:45, **entonces** la cita se registra, porque empezar justo cuando acaba la anterior no es un
   solape.
4. **Dado** que María está ocupada de 10:00 a 10:45, **cuando** recepción reserva a Jorge a las
   10:00 con otro paciente, **entonces** la cita se registra.
5. **Dado** un hueco libre, **cuando** llegan a la vez dos reservas que se pisan para el mismo
   profesional, **entonces** solo una queda registrada y la otra recibe el aviso de que el hueco ya
   está ocupado.
6. **Dado** que son las 12:00, **cuando** recepción intenta reservar una cita para hoy a las 11:30,
   **entonces** la cita no se registra y un mensaje indica que esa hora ya ha pasado.
7. **Dado** un día laborable, **cuando** recepción intenta reservar a las 19:30 una sesión de
   fisioterapia de 45 minutos, **entonces** la cita no se registra y un mensaje indica que terminaría
   fuera del horario de atención. A las 19:15 sí se registra, porque termina a las 20:00.
8. **Dado** un paciente que llama por primera vez, **cuando** recepción crea su ficha durante el alta,
   **entonces** queda elegido para la cita y se conservan el profesional, el servicio, el día y la hora.
9. **Dado** que recepción ha elegido a María, **cuando** consulta los servicios disponibles,
   **entonces** ve los de fisioterapia y ninguno de nutrición.
10. **Dado** un hueco libre, **cuando** se intenta registrar una cita a las 10:07, **entonces** no se
    registra y un mensaje indica que las citas empiezan cada 15 minutos.

---

### Historia 2 - Consultar la agenda del día (Prioridad: P1)

Recepción elige un profesional y un día, y ve de un vistazo qué horas tiene ocupadas y cuáles libres.
Desde un hueco libre puede empezar el alta de una cita.

**Por qué esta prioridad**: es la pantalla de trabajo de recepción; sin ella no se puede ofrecer una
hora al paciente.

**Prueba independiente**: cargar un día con citas conocidas y comprobar que la agenda muestra cada
cita y cada hueco con su inicio y su fin.

**Escenarios de aceptación**:

1. **Dado** que Lucía tiene citas de 10:00 a 10:30 y de 11:00 a 11:45, **cuando** recepción abre su
   agenda de ese día, **entonces** ve ambas citas con hora, paciente, servicio y estado, y ve libre
   el hueco de 10:30 a 11:00.
2. **Dado** un profesional sin citas un día laborable, **cuando** recepción abre su agenda, **entonces** ve
   libre todo el horario de atención, de 9:00 a 20:00.
3. **Dado** que recepción está viendo la agenda de María, **cuando** cambia de profesional o de día,
   **entonces** ve la agenda correspondiente, con el profesional y la fecha completa siempre a la
   vista.
4. **Dado** un hueco libre, **cuando** recepción lo elige, **entonces** empieza el alta con el
   profesional, el día y la primera hora disponible del hueco ya rellenos. Si son las 12:07 y el hueco
   de hoy empezó a las 11:00, se propone las 12:15.
5. **Dado** que una cita se ha cancelado y su hueco se ha vuelto a reservar, **cuando** recepción abre
   la agenda, **entonces** ve la cita nueva como ocupada y distingue la cancelada, que no aparece
   ocupando tiempo.
6. **Dado** un sábado o un domingo, **cuando** recepción abre la agenda, **entonces** ve que la clínica
   está cerrada y no se le ofrece ningún hueco.
7. **Dado** un día con tres citas canceladas, una por cada canal de RN9, **cuando** recepción abre la
   agenda, **entonces** la del canal recepción muestra «Cancelada», las de los canales portal y email
   muestran «Cancelada por el paciente», y ninguna de las tres ocupa tiempo.

---

### Historia 3 - Registrar qué pasó con cada cita (Prioridad: P2)

Recepción marca una cita reservada como completada, cancelada o no asistida.

**Por qué esta prioridad**: mantiene la agenda fiel a la realidad y libera los huecos cancelados,
aunque reservar y consultar ya aportan valor sin ello.

**Prueba independiente**: partir de citas reservadas, aplicar cada acción y comprobar el estado final,
el efecto en el hueco y el rechazo de cualquier segundo cambio.

**Escenarios de aceptación**:

1. **Dado** una cita reservada que ya ha empezado, **cuando** recepción la marca como completada,
   **entonces** queda completada y su intervalo sigue ocupado.
2. **Dado** una cita reservada para mañana, **cuando** recepción la cancela, **entonces** queda
   cancelada y su intervalo vuelve a estar libre.
3. **Dado** una cita reservada cuya hora de inicio ha pasado sin que llegue el paciente, **cuando**
   recepción la marca como no asistida, **entonces** queda no asistida y deja de ocupar tiempo.
4. **Dado** una cita reservada que aún no ha empezado, **cuando** recepción consulta sus acciones,
   **entonces** puede cancelarla, pero no marcarla como completada ni como no asistida.
5. **Dado** una cita cancelada, completada o no asistida, **cuando** se intenta cambiar su estado,
   **entonces** el cambio se rechaza y la cita sigue como estaba.
6. **Dado** una cita reservada, **cuando** recepción elige una acción, **entonces** se le avisa de que no
   se podrá deshacer; si no confirma, la cita sigue reservada.
7. **Dado** una cita reservada, **cuando** recepción la cancela, también si lo hace porque el paciente ha
   llamado para pedirlo, **entonces** queda registrado el canal recepción, sin que nadie tenga que
   indicarlo, y la agenda muestra «Cancelada».
8. **Dado** una cita reservada que ya ha empezado, **cuando** recepción la marca como completada o no
   asistida, **entonces** la cita no tiene canal de cancelación.

---

### Historia 4 - Entrar con la clave de la clínica (Prioridad: P2)

Recepción entra con la clave de su clínica. Quien no la tiene no ve ningún dato.

**Por qué esta prioridad**: la agenda contiene datos personales; es necesaria antes de usarla con
pacientes reales, aunque el valor de la agenda se puede demostrar sin ella.

**Prueba independiente**: intentar ver la agenda sin clave, con una errónea y con la correcta.

**Escenarios de aceptación**:

1. **Dado** que nadie ha entrado, **cuando** se intenta abrir la agenda, **entonces** se pide la clave
   y no se muestra ningún dato.
2. **Dado** la pantalla de acceso, **cuando** se introduce una clave incorrecta, **entonces** se
   deniega el acceso con un mensaje claro que no revela datos de ninguna clínica.
3. **Dado** la pantalla de acceso, **cuando** se introduce la clave de Clínica Eleva, **entonces** se
   abre la agenda de esa clínica.
4. **Dado** que recepción ha entrado, **cuando** pulsa «Salir» o pasan 12 horas desde que entró,
   **entonces** se vuelve a pedir la clave y no se puede ver ni modificar ningún dato sin ella.

---

### Historia 5 - Disponer de una clínica de demostración (Prioridad: P2)

El equipo carga los datos de Clínica Eleva para enseñar y comprobar el producto con una historia
realista que siempre es la misma.

**Por qué esta prioridad**: aporta los profesionales, servicios y pacientes con los que trabaja esta
versión y hace reproducibles las cifras (constitución, principio V).

**Prueba independiente**: cargar los datos dos veces desde cero con la misma fecha de referencia y
comparar el resultado completo.

**Escenarios de aceptación**:

1. **Dado** un producto sin datos, **cuando** se carga la demostración, **entonces** existen Clínica
   Eleva, sus 3 profesionales, sus 4 servicios, 40 pacientes y las citas descritas en FR-023 y FR-024.
2. **Dado** dos cargas desde cero con la misma semilla y la misma fecha de referencia, **cuando** se
   comparan, **entonces** todos sus datos son idénticos.
3. **Dado** los datos de demostración, **cuando** se revisan las citas reservadas o completadas de
   cada profesional, **entonces** ninguna se solapa con otra.
4. **Dado** que Clínica Eleva ya está cargada y recepción ha añadido una cita y completado otra,
   **cuando** se vuelve a cargar la demostración, **entonces** ambas siguen como estaban, se añade solo
   lo que falte y nada queda duplicado.

### Casos límite

- **Solape por cualquier lado**: se rechaza una cita que empieza dentro de otra, termina dentro de
  otra, la contiene, está contenida en ella o coincide exactamente.
- **Hueco demasiado corto**: si el servicio dura más que el hueco elegido y pisa la cita siguiente, se
  rechaza como cualquier otro solape.
- **La agenda ha cambiado mientras se rellenaba el alta**: decide la situación en el momento de
  registrar, no la que se veía en pantalla.
- **Doble pulsación al registrar**: no se crean dos citas.
- **Cancelar y reservar a la vez**: la reserva solo prospera si el hueco ya está libre; nunca quedan
  dos citas ocupándolo.
- **Dos cambios de estado simultáneos sobre la misma cita**: solo se aplica uno; el otro recibe el
  aviso de que la cita ya no está reservada.
- **Dos cancelaciones simultáneas de la misma cita por canales distintos**: solo se aplica una, y el canal
  registrado es el de esa; la otra no lo cambia.
- **Citas canceladas antes de que se registrara el canal**: su canal es recepción, porque era el único
  medio de cancelar.
- **Hora pasada entre abrir y registrar el alta**: se rechaza según RN2.
- **Cita reservada que ya terminó y nadie ha cerrado**: sigue reservada hasta que recepción la marque;
  nunca cambia sola.
- **Cambio de hora de marzo y octubre**: la agenda muestra la hora oficial de la clínica y la duración
  real de cada cita se mantiene.
- **Cambio de profesional durante el alta**: si el servicio elegido no es de la especialidad del nuevo
  profesional, hay que elegir otro.
- **Cita rechazada tras crear una ficha nueva**: la ficha se conserva y sigue elegida para el siguiente
  intento.
- **Mismo paciente a la misma hora con dos profesionales**: ambas citas se registran, sin aviso.
- **El acceso caduca mientras se rellena un alta**: la cita no se registra, se pide la clave de nuevo y
  los datos introducidos se descartan. Es la única excepción a FR-004.
- **Dato de demostración que falta y choca con una cita añadida**: al volver a cargar, prevalece la cita
  añadida y la de demostración que la solaparía no se carga.
- **Pacientes con el mismo nombre**: el teléfono permite distinguirlos al elegirlos.

## Requisitos *(obligatorio)*

### Reglas de negocio

- **RN1 (capital)**: NO DEBE poder crearse una cita que se solape con otra reservada o completada del
  mismo profesional, tampoco si las reservas llegan a la vez: como máximo, una queda registrada. Dos
  citas se solapan si comparten algún instante; que una empiece justo cuando acaba la otra no es
  solape. Las citas canceladas y no asistidas no ocupan tiempo.
- **RN2**: NO DEBE poder crearse una cita cuyo inicio sea anterior al momento de registrarla.
- **RN3**: el fin de una cita DEBE ser siempre su inicio más la duración del servicio.
- **RN4**: toda cita nace reservada y solo puede pasar de reservada a completada, cancelada o no
  asistida. Estos tres estados son definitivos y no se pueden corregir ni deshacer.
- **RN5**: «no asistida» significa exclusivamente que el paciente no se presentó a una cita que seguía
  reservada. No se usa para cancelaciones, ni siquiera las de última hora.
- **RN6**: cada servicio pertenece a una especialidad, y un profesional solo puede tener citas de
  servicios de la suya.
- **RN7**: el horario de atención es de lunes a viernes, de 9:00 a 20:00, igual para todos los
  profesionales. Toda cita DEBE empezar y terminar dentro de él; puede terminar justo a las 20:00.
- **RN8**: toda cita DEBE empezar en punto, y cuarto, y media o menos cuarto.
- **RN9 (canal de cancelación)**: toda cita cancelada DEBE tener exactamente un canal de cancelación, y
  ninguna cita en otro estado DEBE tenerlo. El canal dice por dónde se canceló, no quién lo decidió:
  - *recepción*: desde la agenda de la clínica, también cuando el paciente lo pide por teléfono o en el
    mostrador;
  - *portal*: por el paciente, desde el portal del paciente;
  - *email*: por el paciente, desde el enlace de su recordatorio.

  Lo registra el sistema al cancelar, según el medio usado; nadie lo elige ni lo escribe. Es definitivo,
  como el estado (RN4). Esta regla es la única definición del canal: las specs que ofrezcan cancelar o
  muestren cancelaciones DEBEN remitir a ella.

### Requisitos funcionales

**Alta de citas**

- **FR-001**: Recepción DEBE poder crear una cita eligiendo un profesional, un servicio, un paciente,
  un día y una hora de inicio, todos obligatorios. Solo se ofrecen horas de inicio que cumplen RN8.
- **FR-002**: El sistema DEBE calcular el fin según RN3 y mostrarlo antes de registrar la cita, junto a
  la duración y el precio del servicio. Recepción no introduce el fin.
- **FR-003**: El sistema DEBE aplicar RN1, RN2, RN6, RN7 y RN8 en el momento de registrar la cita, sea
  cual sea la información que se viera en pantalla.
- **FR-004**: Si la cita se rechaza, el sistema DEBE explicar el motivo sin jerga técnica y conservar
  los datos introducidos.
- **FR-005**: Recepción DEBE poder localizar una ficha de paciente por su nombre o su teléfono.
- **FR-006**: Durante el alta de cita, recepción DEBE poder elegir un paciente existente o crear la ficha
  de uno nuevo con nombre, teléfono y email, sin perder los datos ya introducidos. El nombre y el
  teléfono son obligatorios; el email es opcional, pero si se indica DEBE tener un formato válido.
- **FR-007**: El alta DEBE ofrecer solo los servicios de la especialidad del profesional elegido, y el
  sistema DEBE aplicar RN6 al registrar la cita.

**Agenda del día**

- **FR-008**: Recepción DEBE poder ver la agenda de un profesional en un día concreto y cambiar de
  profesional y de día, tanto hacia el pasado como hacia el futuro. Al entrar se muestra el día de hoy.
- **FR-009**: La agenda DEBE mostrar, en orden cronológico, cada cita con inicio, fin, paciente,
  servicio y estado.
- **FR-010**: La agenda DEBE mostrar los huecos libres con su inicio y su fin, y distinguirlos de los
  ocupados sin depender solo del color.
- **FR-011**: Los huecos libres DEBEN calcularse dentro del horario de atención de RN7. Los sábados y
  domingos la agenda DEBE indicar que la clínica está cerrada y no ofrecer huecos.
- **FR-012**: Las citas canceladas y no asistidas DEBEN seguir visibles en su día, diferenciadas y sin
  ocupar tiempo. Según su canal (RN9), una cancelada DEBE mostrar «Cancelada» si es recepción, o
  «Cancelada por el paciente» si es portal o email, sin que la diferencia dependa solo del color.
- **FR-013**: Recepción DEBE poder iniciar el alta desde un hueco libre que no haya pasado, con
  profesional, día y hora de inicio ya rellenos y modificables. La hora propuesta es la primera del
  hueco que cumple RN8 y no ha pasado.
- **FR-014**: Tras crear una cita o cambiar su estado, la agenda DEBE reflejarlo sin que recepción
  tenga que hacer nada más.
- **FR-027**: Mientras la agenda esté abierta, las acciones de cada cita y los huecos que se pueden
  reservar DEBEN ajustarse a la hora actual en un máximo de 1 minuto, sin que recepción tenga que
  recargarla.

**Estados**

- **FR-015**: Recepción DEBE poder cancelar cualquier cita reservada. Al hacerlo, el sistema DEBE
  registrar el canal recepción (RN9) sin pedírselo.
- **FR-016**: Recepción DEBE poder marcar una cita reservada como completada o no asistida solo a
  partir de su hora de inicio.
- **FR-017**: El sistema DEBE rechazar todo cambio de estado no permitido por RN4 y pedir confirmación
  antes de aplicar uno permitido, porque es definitivo.

**Acceso y datos de la clínica**

- **FR-018**: El sistema DEBE exigir la clave de la clínica para ver o modificar cualquier dato, y no
  mostrar ninguno sin ella. El acceso DEBE caducar a las 12 horas de entrar, haya o no actividad, y
  recepción DEBE poder cerrarlo antes con una opción «Salir» siempre visible.
- **FR-019**: Quien entra con la clave de una clínica DEBE ver y modificar solo los datos de esa
  clínica. Una cita solo puede unir profesional, servicio y paciente de la misma clínica.

**Presentación**

- **FR-020**: Las fechas DEBEN mostrarse con día de la semana, día, mes en letra y año, y las horas en
  formato de 24 horas (por ejemplo, «martes, 22 de diciembre de 2026, 16:30»). Los precios DEBEN
  mostrarse en euros con dos decimales (por ejemplo, «40,00 €»).
- **FR-021**: La interfaz DEBE ser moderna, limpia y utilizable tanto en un portátil como en un móvil,
  sin perder funciones ni exigir desplazamiento horizontal; con textos y controles de contraste y
  tamaño accesibles (nivel AA de WCAG 2.2); y en español de España.

**Datos de demostración**

- **FR-022**: El sistema DEBE poder cargar Clínica Eleva con estos profesionales y servicios, además
  de 40 pacientes ficticios con nombre, teléfono y email:

  | Profesional | Especialidad |
  |-------------|--------------|
  | María | Fisioterapia |
  | Jorge | Fisioterapia |
  | Lucía | Nutrición |

  | Servicio | Especialidad | Duración | Precio |
  |----------|--------------|----------|--------|
  | Sesión de fisioterapia | Fisioterapia | 45 min | 40,00 € |
  | Primera visita de fisioterapia | Fisioterapia | 60 min | 50,00 € |
  | Consulta de nutrición | Nutrición | 30 min | 35,00 € |
  | Primera visita de nutrición | Nutrición | 45 min | 45,00 € |

- **FR-023**: La demostración DEBE incluir las 8 semanas anteriores a la fecha de referencia, con todas
  sus citas cerradas: entre el 9 % y el 11 % no asistidas, entre el 7 % y el 9 % canceladas y el resto
  completadas. Cada profesional DEBE tener entre 4 y 8 citas cada día laborable de ese periodo.
  Todas las canceladas de la demostración DEBEN tener el canal recepción (RN9).
- **FR-024**: La demostración DEBE incluir, en las 2 semanas que empiezan en la fecha de referencia,
  entre 3 y 6 citas reservadas por profesional y día laborable, y dejar cada uno de esos días al menos
  un hueco libre de 60 minutos o más.
- **FR-025**: La carga desde cero con la misma semilla y la misma fecha de referencia DEBE producir
  exactamente los mismos datos. Estos DEBEN cumplir todas las reglas, salvo RN2, que no se aplica a la historia de
  demostración.
- **FR-026**: Si Clínica Eleva ya tiene datos, volver a cargar la demostración DEBE conservar sin cambios
  todo lo existente, incluidos los estados de las citas, y añadir solo los datos de demostración que
  falten, sin duplicados y sin incumplir RN1. DEBE usar la fecha de referencia de la primera carga y no
  modificar los datos de otras clínicas.

### Entidades principales

- **Clínica**: consulta que usa CitaClara. Tiene nombre y clave de panel. Agrupa a sus profesionales,
  servicios, pacientes y citas.
- **Profesional**: persona que atiende. Tiene nombre y especialidad. Pertenece a una clínica.
- **Servicio**: lo que se presta en una cita. Tiene nombre, especialidad, duración en minutos y precio
  en euros. Pertenece a una clínica.
- **Paciente**: ficha de la persona atendida. Tiene nombre, teléfono y email. Pertenece a una clínica y
  no tiene acceso al producto.
- **Cita**: une un profesional, un servicio y un paciente. Tiene inicio, fin y estado: reservada,
  completada, cancelada o no asistida. Si está cancelada, tiene también su canal de cancelación:
  recepción, portal o email (RN9).

## Criterios de éxito *(obligatorio)*

### Resultados medibles

- **SC-001**: En 100 rondas de 10 reservas simultáneas del mismo hueco libre, cada ronda termina con
  exactamente una cita registrada y 9 rechazos comprensibles.
- **SC-002**: En cualquier momento, incluidos los datos de demostración, hay cero solapes entre citas
  reservadas o completadas de un mismo profesional.
- **SC-003**: Una persona de recepción sin formación previa registra una cita de un paciente existente
  en menos de 1 minuto, al primer intento.
- **SC-004**: Al menos 9 de cada 10 personas que ven la agenda por primera vez identifican en menos de
  10 segundos el siguiente hueco libre de un profesional.
- **SC-005**: La agenda de un día aparece en menos de 2 segundos con los datos de demostración
  completos.
- **SC-006**: Todas las tareas de las historias 1 a 4 se pueden completar en una pantalla de portátil
  (1366 px de ancho) y en una de móvil (360 px de ancho).
- **SC-007**: Dos cargas de la demostración desde cero con la misma semilla y fecha de referencia presentan cero
  diferencias.
- **SC-008**: Sin la clave correcta, cero datos de la clínica quedan accesibles.

## Supuestos

- **Acceso simplificado (deuda consciente)**: una sola clave compartida por clínica, sin usuarios
  individuales, permisos, recuperación de clave ni registro de quién hizo cada cambio. Debe revisarse
  en una spec propia antes de ampliar el acceso. El canal de cancelación (RN9) no cambia esto: dice por
  dónde se canceló, no qué persona lo hizo.
- **Canales de otras specs**: la 001 define los tres canales y cómo se ven en la agenda, pero solo produce
  cancelaciones por recepción. Hasta que se integren la 002 y la 003 no habrá citas con los canales portal
  y email.
- **Catálogo sin gestión**: profesionales y servicios proceden de los datos cargados; la 001 no ofrece
  pantallas para crearlos, editarlos ni borrarlos.
- **Fichas de paciente**: la 001 solo permite crearlas durante el alta de cita; no permite editarlas ni
  borrarlas. Varias fichas pueden compartir teléfono, por ejemplo en una familia.
- **Horario fijo**: el horario de RN7 no se puede modificar en la 001 y no contempla festivos,
  vacaciones ni pausas.
- **Citas sin edición**: para cambiar la hora, el servicio o el profesional se cancela la cita y se
  crea otra.
- **Estados definitivos**: un error al marcar no se puede deshacer en la 001; de ahí la confirmación.
- **Solape de pacientes**: RN1 protege al profesional. La 001 no impide ni avisa de que un mismo
  paciente tenga citas simultáneas con profesionales distintos.
- **Hora oficial**: todas las clínicas usan la hora peninsular española.
- **Fecha de referencia de la demostración**: por defecto es el día de la carga y puede fijarse para
  reproducir una historia concreta. Las citas de ese día se cargan reservadas, aunque su hora haya
  pasado.
- **Cifras de demostración reproducibles**: las cifras que citen las specs y la analítica se obtienen de
  una carga desde cero. Tras añadir citas o cambiar estados, volver a cargar no restaura esas cifras.
- **Cifras aproximadas de la petición**: «~40 pacientes» se fija en 40; «~10 %» y «~8 %» se fijan con
  un margen de ±1 punto sobre el total de citas de las 8 semanas.

## Fuera de alcance

Van en specs propias: cualquier acceso del paciente, recordatorios, analítica y pagos online.

Sobre el canal de cancelación (RN9), también quedan fuera: cancelar desde el portal (002) y desde el
enlace del recordatorio (003), los textos que ve el paciente sobre una cita cancelada (002) y cualquier
filtro o recuento por canal.
