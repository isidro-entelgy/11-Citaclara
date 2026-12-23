# Plan de implementación: Núcleo de agenda

**Rama**: `001-nucleo-agenda` | **Fecha**: 2026-12-22 | **Spec**: [spec.md](./spec.md)

**Entrada**: especificación de `specs/001-nucleo-agenda/spec.md` y la petición «Selecciona un stack
tecnológico moderno que permita crear una aplicación con una apariencia profesional y adaptada al estilo
del año 2026».

## Resumen

Recepción entra con la clave de su clínica, consulta la agenda diaria de cada profesional, reserva citas y
registra qué pasó con ellas. Será una sola aplicación web con Next.js, React y TypeScript, y PostgreSQL
como base de datos. La interfaz usará Tailwind CSS y shadcn/ui con una identidad propia.

PostgreSQL impide por sí mismo que un profesional tenga dos citas solapadas. Además, las escrituras de un
mismo profesional se atienden por turno para que las reservas simultáneas reciban una respuesta rápida y
comprensible. Las decisiones y las pruebas previas están en [research.md](./research.md).

**Enmienda del 2026-12-23**: cada cita cancelada guarda su canal de cancelación (RN9). Supone una columna,
una migración y una etiqueta más en la agenda; no hay pantallas, acciones ni dependencias nuevas. Ver
D11 en [research.md](./research.md).

## Contexto técnico

**Lenguaje y versión**: TypeScript 7.1 en modo estricto; Node.js 24 LTS

**Dependencias principales**: Next.js 16.5, React 19.3, Tailwind CSS 4.3, shadcn/ui con Base UI 1.10,
Lucide, `postgres` 4.3 y `temporal-polyfill` 1.0. El archivo de bloqueo fija las versiones exactas.

**Almacenamiento**: PostgreSQL 18.7 con `btree_gist` y `unaccent`

**Pruebas**: Vitest 5 con PostgreSQL real; Playwright 1.66 con axe; Biome 2

**Plataforma**: navegadores actuales en portátil y móvil; servidor Node.js

**Tipo de proyecto**: aplicación web única

**Rendimiento**: agenda visible en menos de 2 segundos con la demostración completa (SC-005)

**Restricciones**: cero solapes; WCAG 2.2 AA; de 360 a 1366 px sin desplazamiento horizontal; hora de
Madrid; acceso de 12 horas; todo en español de España

**Escala**: clínicas de 2 a 5 profesionales; tres pantallas; demostración con 3 profesionales, 40
pacientes y 10 semanas de citas

No quedan aspectos por aclarar.

## Comprobación de la constitución

*Revisada antes de la investigación y después del diseño.*

| Principio | Resultado | Cómo se cumple |
|---|---|---|
| I. La spec va primero | Cumple | Spec aprobada el 2026-12-22, enmienda RN9 aprobada el 2026-12-23 y propietario registrado en `specs/MAPA.md` |
| II. Números | Cumple | Céntimos enteros, instantes con zona horaria y formato único `es-ES` |
| III. Solape | Cumple | Restricción en la base de datos, turno por profesional y pruebas simultáneas |
| IV. Simplicidad | Cumple | Una aplicación, seis tablas, sin API pública, ORM ni librería de autenticación |
| V. Datos reproducibles | Cumple | Generador determinista con semilla y fecha guardadas |
| VI. Tests | Cumple | Cada test cita su regla, requisito o escenario |
| VII. Interfaz clara | Cumple | Contrato de pantallas, mensajes sin jerga y pruebas de accesibilidad |
| VIII. Español | Cumple | Interfaz, documentación, datos y vocabulario de negocio en el código |

**Resultado**: el diseño no incumple ningún principio y la implementación puede empezar.

## Estructura del proyecto

### Documentación de esta feature

```text
specs/001-nucleo-agenda/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── checklists/requirements.md
├── contracts/
│   ├── acciones.md
│   ├── carga-demo.md
│   └── pantallas.md
└── tasks.md             # lo generará /speckit-tasks
```

### Código fuente

```text
src/
├── app/
│   ├── entrar/
│   ├── agenda/
│   ├── citas/nueva/
│   ├── layout.tsx
│   └── globals.css      # variables visuales
├── components/
│   ├── ui/              # componentes de shadcn/ui
│   ├── agenda/
│   └── citas/
├── dominio/             # reglas puras: horario, huecos, estados, formato
├── servidor/            # acceso, consultas y transacciones
├── acciones/            # entrada desde los formularios
└── demo/                # generador determinista
db/migraciones/          # SQL numerado
scripts/                 # migrar y cargar la demostración
tests/
├── unidad/
├── integracion/
└── e2e/
compose.yaml
.env.example
```

**Decisión de estructura**: un único proyecto. `dominio/` no conoce Next.js ni la base de datos y recibe la
hora actual como parámetro. Solo `servidor/` consulta PostgreSQL. Las acciones validan la entrada y llaman a
`servidor/`, donde se comprueba el acceso. Los scripts usan importaciones relativas para ejecutarse
directamente con Node.

## Estrategia de pruebas

- **Unidad**: horario, cuartos de hora, huecos, hora propuesta, estados, formatos y cambio de hora.
- **Integración**: solape por cada lado, citas contiguas, reservas simultáneas, cancelar mientras se
  reserva, dos cambios de estado a la vez, canal de cancelación y su migración, separación entre clínicas y
  recarga de la demostración.
- **Recorridos**: historias 1 a 4 en ambos anchos, teclado, accesibilidad, caducidad y salida.

Cada test de integración crea su propia clínica, de modo que pueden ejecutarse en paralelo.

## Riesgos y decisiones pendientes

| Asunto | Efecto | Tratamiento |
|---|---|---|
| Intentos de clave sin límite | Alguien podría probar claves de forma automática | Claves de 16 caracteres como mínimo; decidirlo en una spec antes de publicar con datos reales |
| Vitest, Playwright y axe sin probar con este conjunto | Posible ajuste de versiones | Verificarlos en la primera tarea |
| Alojamiento sin decidir | No se puede publicar todavía | Fuera de esta spec; la aplicación solo exige Node.js y PostgreSQL |
| La 002 y la 003 dependen del canal (RN9) | Sus migraciones chocarían con la de la 001 | Integrar antes la 001 y numerar las suyas a partir de 005 |
| SC-003 y SC-004 requieren personas | Los tests no los demuestran | Prueba con recepción antes de darlos por cumplidos |

## Complejidad justificada

No hay incumplimientos que justificar.
