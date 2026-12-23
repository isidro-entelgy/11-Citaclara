# Mapa de specs

Cada spec tiene un único propietario. Para cambiar una spec ajena, primero hay que acordarlo con esa persona.

| N.º | Nombre | Propietario | Estado | Consume | La consumen |
|---|---|---|---|---|---|
| 001 | [Núcleo de agenda](./001-nucleo-agenda/spec.md) | Isidro Bellón | Implementada | Ninguna | 002, 003, 004 |
| 002 | Portal del paciente (rama `002-portal-paciente`) | Isidro Bellón | Borrador | 001 | 003 |
| 003 | Recordatorios de cita (rama `003-recordatorios-cita`) | Isidro Bellón | Borrador | 001, 002 | Ninguna |
| 004 | Panel de analítica de la clínica (rama `004-analitica-clinica`) | Isidro Bellón | Borrador | 001 | Ninguna |

- **Estados**: borrador, en revisión o implementada.
- **Consume**: la spec usa reglas, entidades o datos que define la otra.
- **Ramas**: las specs 002, 003 y 004 aún no están en `main`; al integrar cada una, su nombre pasa a enlazar su `spec.md`.

## Dominio de cada spec

**001 - Núcleo de agenda.** Define la clínica, sus profesionales, servicios, pacientes y citas, y cómo recepción reserva sin solapes, consulta la agenda del día y cierra cada cita, con acceso por clave de clínica y datos de demostración.

**002 - Portal del paciente.** Define cómo el paciente entra con un código enviado a su email, ve sus citas y las cancela, incluido el plazo único de 24 horas (RP2) que rige en cualquier canal del paciente.

**003 - Recordatorios de cita.** Define el proceso diario que envía un único recordatorio por email de cada cita reservada que empieza entre 24 y 48 horas después, con un enlace para cancelarla dentro del plazo de la 002.

**004 - Panel de analítica de la clínica.** Define las métricas de solo lectura de las últimas 8 semanas: ocupación y tasa de no asistencia por profesional, e ingresos por servicio.
