# CitaClara

Agenda para clínicas y consultas pequeñas. Recepción entra con la clave de su clínica, consulta el día de
cada profesional, reserva citas sin solapes y registra qué pasó con ellas.

## Puesta en marcha

Necesitas Node.js 24 con npm, Docker Desktop abierto y los puertos 3000 y 5432 libres. Los comandos son
para PowerShell.

1. Instala las dependencias y crea tu configuración:

   ```powershell
   npm ci
   Copy-Item .env.example .env.local
   ```

2. En `.env.local`, sustituye `CLAVE_SAL` por un texto secreto y `CLAVE_DEMO` por una clave de 16
   caracteres como mínimo. Ese archivo no se sube al repositorio.

3. Arranca la base de datos, crea las tablas y carga la clínica de demostración:

   ```powershell
   docker compose up -d --wait
   npm run migrar
   npm run demo
   ```

4. Arranca la aplicación:

   ```powershell
   npm run dev
   ```

Abre <http://localhost:3000> y entra con el valor de `CLAVE_DEMO`.

La demostración, Clínica Eleva, toma como referencia el día de la primera carga. Para reproducir una
historia concreta, indícalo en esa primera carga: `npm run demo -- --fecha 2026-12-22`. Volver a cargarla
conserva lo que hayas añadido y solo completa lo que falte.

## Comandos

| Comando                           | Para qué sirve                                          |
| --------------------------------- | ------------------------------------------------------- |
| `npm run dev`                     | Aplicación en desarrollo                                |
| `npm run build` y `npm run start` | Aplicación compilada                                    |
| `npm run migrar`                  | Aplica las migraciones pendientes                       |
| `npm run demo`                    | Carga o completa Clínica Eleva                          |
| `npm run verificar`               | Formato, análisis, tipos y compilación                  |
| `npm test`                        | Reglas e integración con PostgreSQL                     |
| `npm run test:e2e`                | Recorridos, accesibilidad y rendimiento en el navegador |

Las pruebas usan una base de datos propia, `citaclara_pruebas`, que se crea sola. Antes de la primera
ejecución de `npm run test:e2e`, instala su navegador con `npx playwright install chromium`; además, el
puerto 3100 debe estar libre.

## Problemas conocidos

- **`npm test` falla con «Vitest failed to find the current suite»**: en Windows ocurre si la terminal está
  en `c:\…`, con la unidad en minúscula. Entra en la carpeta con `cd C:\…` y repite.
- **«La clave no es correcta» tras cambiar `CLAVE_SAL` o `CLAVE_DEMO`**: la clave queda fijada en la primera
  carga y depende de ambos valores. Recupera los que tenías entonces.

## Documentación

- [Guía de validación](specs/001-nucleo-agenda/quickstart.md): pruebas y comprobación manual paso a paso.
- [Especificación](specs/001-nucleo-agenda/spec.md) y [plan](specs/001-nucleo-agenda/plan.md) del núcleo de
  agenda.
- [Mapa de specs](specs/MAPA.md): quién responde de cada una.
- [Constitución](.specify/memory/constitution.md): principios y condiciones para integrar cambios.
