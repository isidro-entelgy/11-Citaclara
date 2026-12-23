# Investigación: Núcleo de agenda

**Fecha**: 2026-12-22 | **Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

Las versiones se consultaron ese día en el registro de npm y en endoflife.date. «Probado» significa
que se ejecutó en un proyecto desechable, fuera de este repositorio.

## D1. Aplicación web: Next.js 16.5, React 19 y TypeScript 7

**Decisión**: una sola aplicación Next.js 16.5.3 (App Router) con React 19.3.1 y TypeScript 7.1.2 en
modo estricto, sobre Node.js 24 LTS. Las pantallas se leen en el servidor y las escrituras usan
acciones de servidor.

**Motivo**: interfaz y servidor comparten proyecto, tipos y despliegue, sin una API aparte que nadie ha
pedido. Es una base actual, con soporte y con el ecosistema de componentes que necesita D2.

**Probado**: `next build` y `tsc --noEmit` terminan bien con TypeScript 7.1.2, Biome y shadcn/ui.

**Ajuste**: la plantilla activa `cacheComponents`. Se desactiva: la agenda debe leerse siempre al
momento y contiene datos personales, así que no se guarda en caché.

**Alternativas descartadas**:

- *Vite + API separada*: dos piezas que coordinar y un contrato HTTP sin consumidor externo.
- *SvelteKit o Nuxt*: válidos, pero con menos componentes accesibles listos para usar.
- *Node.js 26*: ya es LTS, pero el equipo tiene la 24, con soporte hasta abril de 2028.

## D2. Apariencia: Tailwind CSS 4, shadcn/ui sobre Base UI y Lucide

**Decisión**: Tailwind CSS 4.3, componentes de shadcn/ui con Base UI (su opción por defecto desde julio
de 2026) e iconos Lucide. La dirección visual está en [contracts/pantallas.md](./contracts/pantallas.md).

**Motivo**: el código de los componentes queda en el repositorio y se adapta a la marca. Base UI
resuelve teclado, foco y diálogos, lo que facilita cumplir WCAG 2.2 AA (FR-021).

**Qué se entiende por «estilo 2026»**: superficies limpias, mucho aire, una tipografía variable, color
contenido en OKLCH, bordes suaves y transiciones breves que explican cambios. Se evitan los degradados
llamativos y el efecto cristal porque restan contraste. Es un criterio de diseño, no una medición.

**Sin modo oscuro**: la spec no lo pide (principio IV). Los colores se definen como variables, por lo
que una spec posterior podrá añadirlo.

**Alternativas descartadas**: *MUI o Ant Design* (aspecto reconocible y más difícil de personalizar);
*componentes propios desde cero* (más riesgo de accesibilidad); *una librería de calendario* (la agenda
es de un profesional y un día, y no requiere arrastrar ni vistas semanales).

## D3. Datos: PostgreSQL 18

**Decisión**: PostgreSQL 18.7, con las extensiones incluidas `btree_gist` y `unaccent`.

**Motivo**: puede prohibir intervalos solapados en la propia base de datos, de modo que RN1 se cumple
aunque falle el código de la aplicación.

**Alternativas descartadas**:

- *SQLite*: más simple de instalar, pero sin restricción de solape; la garantía dependería del código.
- *MySQL*: tampoco ofrece restricciones de exclusión.
- *PostgreSQL 19*: su versión 19.0 es de noviembre de 2026; nada de lo que aporta hace falta aquí.

## D4. Garantía de no solape (RN1)

**Decisión**: dos piezas con funciones distintas.

1. **Garantía**: restricción de exclusión sobre `(profesional_id, tstzrange(inicio, fin))`, solo para
   citas `reservada` o `completada`. El intervalo incluye el inicio y excluye el fin, así que las citas
   contiguas son válidas.
2. **Turno**: toda transacción que escriba en la agenda bloquea primero la fila del profesional con
   `SELECT … FOR NO KEY UPDATE`.

El turno no sustituye a la garantía: evita interbloqueos. El código fuente de PostgreSQL advierte de
que dos inserciones simultáneas en conflicto pueden esperarse mutuamente hasta que una se aborta.

**Probado** en PostgreSQL 18.7 con 10 reservas simultáneas del mismo hueco por ronda:

| | Rondas | Con una sola cita | Rechazos `23P01` | Interbloqueos `40P01` | Peor ronda |
|---|---|---|---|---|---|
| Solo restricción | 15 | 15 | 90 | 45 | 9.098 ms |
| Restricción y turno | 100 | 100 | 900 | 0 | 40 ms |

También se comprobó que una cita contigua se acepta y que un hueco cancelado se puede reutilizar. Son
medidas de un equipo de desarrollo: sirven para comparar, no como compromiso de rendimiento.

**Alternativas descartadas**: *consultar antes de insertar* (dos reservas simultáneas verían el hueco
libre); *aislamiento serializable* (obliga a reintentar y no protege de escrituras externas).

## D5. Acceso a datos: SQL con `postgres`

**Decisión**: cliente `postgres` 4.3 con consultas parametrizadas, migraciones `.sql` numeradas y un
pequeño script que las aplica en orden, cada una en su transacción.

**Motivo**: son seis tablas y la regla capital se expresa en SQL. Node 24 ejecuta TypeScript
directamente, así que los scripts no necesitan otra herramienta.

**Alternativas descartadas**: *Drizzle* (la restricción de exclusión exigiría igualmente una migración
SQL manual, y su versión 1.0 sigue en candidata); *Prisma* (más piezas y el mismo límite).

## D6. Fechas, horas e importes (principio II)

**Decisión**:

- Los instantes se guardan como `timestamptz` y se convierten con `Europe/Madrid`.
- Los cálculos usan `Temporal` mediante `temporal-polyfill` 1.0, porque Node 24 no lo activa de serie.
- Los importes son céntimos enteros. `Intl` da formato a fechas y precios con `es-ES`.
- El instante actual se pasa como parámetro a las reglas, para poder probarlas.

**Probado**: 16:30 del 22-12-2026 se guarda como 15:30 UTC y se muestra «martes, 22 de diciembre de
2026, 16:30»; 4.000 céntimos se muestran «40,00 €».

**Alternativas descartadas**: *`Date` sin apoyo* (depende de la zona del servidor); *date-fns o Luxon*
(válidos, pero `Temporal` es el estándar).

## D7. Acceso con clave de clínica (FR-018, FR-019)

**Decisión**:

- La clave se guarda como huella `scrypt` con una sal secreta común (`CLAVE_SAL`). Así se localiza la
  clínica solo con la clave, sin guardarla en claro.
- Al entrar se crea un acceso con caducidad fija a 12 horas. El navegador recibe un identificador
  aleatorio en una cookie `HttpOnly`, `SameSite=Lax` y, en producción, `Secure`. La base de datos solo
  guarda su huella.
- «Salir» borra el acceso en la base de datos, por lo que una copia de la cookie deja de servir.
- Cada lectura y cada acción comprueba el acceso junto a los datos. Next.js recomienda no confiar esta
  comprobación solo a `proxy` ni a los layouts.
- La página vuelve a pedir la clave al cumplirse las 12 horas, para que no queden datos a la vista.

**Alternativas descartadas**: *cookie firmada sin tabla* (no se puede anular al salir); *una librería de
autenticación* (pensada para usuarios individuales, que esta spec excluye).

**Riesgo abierto**: la spec no pide limitar los intentos fallidos. Se reduce exigiendo claves de al
menos 16 caracteres al cargar una clínica. Antes de exponer el producto en internet con pacientes
reales debe decidirse en una spec.

## D8. Datos de demostración (FR-022 a FR-026)

**Decisión**: un generador puro que, con una semilla y una fecha, devuelve siempre los mismos datos,
incluidos los identificadores. Los estados se reparten por cupos (10 % no asistidas y 8 % canceladas,
redondeados) y se barajan con la semilla; no se sortean uno a uno.

La carga inserta con `ON CONFLICT DO NOTHING`. Conserva lo existente, no duplica y omite cualquier cita
de demostración que choque con una añadida. **Probado**: una inserción que solapa añade cero filas sin
error. La clínica guarda la semilla y la fecha de su primera carga para reutilizarlas.

**Alternativas descartadas**: *Faker* (sus datos pueden cambiar entre versiones); *un volcado SQL* (no
admite otra fecha de referencia).

## D9. Pruebas y calidad

**Decisión**: Vitest 5 para reglas e integración con PostgreSQL real; Playwright 1.66 con axe para
recorridos, accesibilidad y anchos de 360 y 1366 px; Biome 2 para formato y análisis.

**Motivo**: la simultaneidad no se puede comprobar con una base de datos simulada. Biome evita el
conflicto de `eslint-config-next` 16.5.3, que exige TypeScript anterior a 6.1.

**Por comprobar al empezar**: Vitest, Playwright y axe no formaron parte de la prueba previa.

## D10. Entorno

**Decisión**: PostgreSQL en Docker Compose para desarrollo y pruebas; la aplicación se ejecuta con
Node. El alojamiento en producción no se decide: la spec no lo pide.

**Limitación conocida**: los binarios de PostgreSQL para Windows fallaron al arrancar desde una ruta con
tilde. Docker evita el problema, pero Docker Desktop debe estar abierto.

## D11. Canal de cancelación (RN9)

**Decisión**: una columna `cancelada_desde` en `cita`, con los valores `recepcion`, `portal` y `email`. La
base de datos exige que exista si y solo si la cita está cancelada. `cambiarEstadoCita` guarda `recepcion`
en la misma escritura que cancela, y la carga de la demostración también.

**Motivo**: resuelve S2 de la revisión cruzada con un solo dato, que pertenece a la 001. La restricción
impide cancelar sin decir por dónde, también desde otras features. La demostración asigna el canal al cargar,
no en el generador, así que la semilla sigue dando la misma historia.

**Alternativas descartadas**: *que la 002 creara la columna y la 003 la ampliara* (el dato tendría dos
dueños); *un estado por canal* (cambiaría RN4 y la restricción de RN1); *guardar también el momento de la
cancelación* (ninguna regla de la 001 lo necesita).

## Fuentes

- Next.js: [instalación](https://nextjs.org/docs/app/getting-started/installation),
  [autenticación](https://nextjs.org/docs/app/guides/authentication) y
  [seguridad de datos](https://nextjs.org/docs/app/guides/data-security)
- shadcn/ui: [Base UI por defecto](https://ui.shadcn.com/docs/changelog/2026-07-base-ui-default)
- PostgreSQL: [rangos](https://www.postgresql.org/docs/current/rangetypes.html),
  [`INSERT`](https://www.postgresql.org/docs/current/sql-insert.html) y
  [`execIndexing.c`](https://raw.githubusercontent.com/postgres/postgres/master/src/backend/executor/execIndexing.c)
