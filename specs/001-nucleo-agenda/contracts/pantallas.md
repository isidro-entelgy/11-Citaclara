# Contrato: pantallas y dirección visual

**Plan**: [../plan.md](../plan.md) | **Operaciones**: [acciones.md](./acciones.md)

## Recorridos

| Ruta | Contenido | Sin acceso |
|---|---|---|
| `/` | Lleva a la agenda | Lleva a `/entrar` |
| `/entrar` | Campo de clave y botón «Entrar» | Visible |
| `/agenda?profesional=…&fecha=…` | Agenda del día; sin parámetros, hoy y el primer profesional por nombre | Lleva a `/entrar` |
| `/citas/nueva?profesional=…&fecha=…&hora=…` | Alta de cita, con valores modificables | Lleva a `/entrar` |

Las direcciones no contienen nombres, teléfonos ni emails.

## Agenda

- Cabecera siempre visible con profesional, fecha completa y «Salir».
- Selector de profesional, día anterior, día siguiente, elección de fecha y «Hoy».
- Una columna cronológica alterna citas y huecos, cada uno con inicio y fin. La altura orienta sobre la
  duración, pero nunca recorta el texto.
- Cada hueco dice «Libre». Si se puede reservar, incluye «Reservar»; el siguiente disponible se destaca.
- Las citas canceladas y no asistidas aparecen debajo, en orden, bajo «No ocupan tiempo».
- Una cancelada dice «Cancelada» si su canal es recepción y «Cancelada por el paciente» si es portal o email.
- Cada cita reservada ofrece solo las acciones permitidas. Todas piden confirmación con el paciente, la
  hora, el nuevo estado y «No se podrá deshacer».
- En fin de semana se muestra «La clínica está cerrada» y ningún hueco.
- Con la agenda abierta, los huecos reservables y las acciones se ajustan a la hora actual cada minuto y al
  recuperar la pestaña (FR-027). No se avisa en directo de cambios hechos desde otro equipo.

## Alta de cita

- Orden: profesional, servicio, paciente, día y hora. Cambiar de profesional vacía el servicio si no es de
  su especialidad.
- El paciente se busca por nombre o teléfono; los resultados muestran ambos. «Nuevo paciente» abre su
  ficha sin salir del alta.
- Antes de registrar se ve un resumen con fecha completa, inicio, fin, duración y precio.
- Mientras se registra, el botón queda desactivado. Un rechazo conserva todos los datos y se anuncia
  también a los lectores de pantalla.
- Al terminar se vuelve a la agenda del profesional y el día de la cita, ya actualizada.

## Caducidad

Al cumplirse las 12 horas, la página retira los datos y lleva a `/entrar`. Se comprueba también al volver
a una pestaña o a una página anterior. Los datos de un alta sin registrar se descartan: al volver a entrar,
el formulario aparece vacío.

## Dirección visual

**Idea**: calma y precisión. La hora y el siguiente hueco son lo primero que se ve.

| Aspecto | Decisión |
|---|---|
| Tipografía | Geist Variable, servida por la propia aplicación; cifras tabulares en las horas |
| Tamaños | Texto base de 16 px; horas de la agenda más destacadas |
| Color | Fondo claro neutro, tinta oscura y verde azulado como único acento; variables OKLCH |
| Superficies | Bordes finos, esquinas de unos 12 px y sombra solo en capas flotantes |
| Movimiento | Transiciones de 150–200 ms al cambiar de día o estado; ninguna con movimiento reducido |
| Iconos | Lucide, siempre con texto en acciones y estados |

Los estados se distinguen por texto e icono, además del color.

| Estado | Icono | Tratamiento |
|---|---|---|
| Libre | Más | Borde discontinuo y fondo claro |
| Reservada | Reloj | Fondo de acento suave |
| Completada | Marca de verificación | Fondo neutro |
| Cancelada | Aspa | Sin fondo, en su sección |
| Cancelada por el paciente | Aspa | Sin fondo, en su sección |
| No asistida | Persona ausente | Sin fondo, en su sección |

## Accesibilidad y adaptación

- WCAG 2.2 AA: contraste mínimo de 4,5:1 en texto y 3:1 en controles e indicadores.
- Controles de al menos 44 × 44 px, por encima del mínimo de la norma.
- Todo se puede hacer con teclado, con foco visible y sin que la cabecera lo tape.
- A 360 px hay una sola columna y los diálogos ocupan el ancho. A 1366 px, la fecha y los profesionales
  pasan a un panel lateral. Ninguna función desaparece ni hay desplazamiento horizontal.
