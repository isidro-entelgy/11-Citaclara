# Guía de validación: Núcleo de agenda

**Plan**: [plan.md](./plan.md) | **Spec**: [spec.md](./spec.md)

## Requisitos

- Node.js 24 LTS y npm
- Docker Desktop abierto
- Puertos 3000 y 5432 libres

## Preparación

```powershell
npm ci
npx playwright install chromium
Copy-Item .env.example .env.local
docker compose up -d --wait
npm run migrar
npm run demo -- --fecha 2026-12-22
npm run dev
```

Antes de cargar la demostración, sustituye en `.env.local` los valores de `CLAVE_SAL` y `CLAVE_DEMO`. Ese
archivo no se sube al repositorio. Abre `http://localhost:3000` y entra con `CLAVE_DEMO`.

## Pruebas automáticas

```powershell
npm run verificar     # formato, análisis, tipos y compilación
npm test              # reglas e integración con PostgreSQL
npm run test:e2e      # recorridos, accesibilidad y tamaños de pantalla
```

Las pruebas usan una base de datos propia, `citaclara_pruebas`; no tocan la demostración. Cada test cita la
regla o el escenario que comprueba, por ejemplo `[RN1]` o `[H1-E5]`.

## Validación manual

| # | Pasos | Resultado esperado | Referencia |
|---|---|---|---|
| 1 | Abrir `/agenda` sin entrar y probar una clave errónea | Se pide la clave y no aparece ningún dato | H4, SC-008 |
| 2 | Entrar y elegir a María en el siguiente día laborable | Fecha completa, citas y huecos con inicio y fin | H2 |
| 3 | Reservar una sesión de fisioterapia desde un hueco suficiente | Fin 45 minutos después y precio 40,00 €; la agenda se actualiza | H1-E1, FR-014 |
| 4 | Reservar 15 minutos después para María | Se rechaza por hueco ocupado y se conservan los datos | H1-E2 |
| 5 | Cancelar la primera cita y confirmar | Pasa a «No ocupan tiempo» como «Cancelada» y el hueco se puede reservar | H3-E2, H3-E7, H2-E5 |
| 6 | Abrir un sábado | «La clínica está cerrada», sin huecos | H2-E6 |
| 7 | Repetir `npm run demo` | No cambia lo añadido ni se duplica nada | H5-E4 |
| 8 | Repetir los pasos 2 a 5 con 360 px de ancho | Mismas funciones, sin desplazamiento horizontal | SC-006 |
| 9 | Pulsar «Salir» y volver atrás en el navegador | Se pide la clave y no se ven datos | H4-E4 |

## Criterios de éxito

| Criterio | Comprobación |
|---|---|
| SC-001 | Integración: 100 rondas de 10 reservas simultáneas |
| SC-002 | Consulta de solapes tras la demostración y tras las pruebas simultáneas |
| SC-003 y SC-004 | Prueba con personas de recepción; no se pueden dar por cumplidos con tests |
| SC-005 | Recorrido de Playwright sobre la aplicación compilada y la demostración completa |
| SC-006 | Playwright a 1366 y 360 px, con axe en todas las pantallas |
| SC-007 | Dos cargas desde cero comparadas campo a campo |
| SC-008 | Todas las rutas y acciones sin acceso, con acceso caducado y tras salir |

Las operaciones y sus mensajes están en [contracts/acciones.md](./contracts/acciones.md).

## Resultados

### 23 de diciembre de 2026

En un equipo de desarrollo con Windows 11, Node.js 24.10.0 y PostgreSQL 18.7.

| Comprobación | Resultado |
|---|---|
| `npm run verificar` | Correcto |
| `npm test` | 238 pruebas correctas |
| `npm run test:e2e` | 104 pruebas correctas |
| Pasos manuales 1 a 9 | Correctos |

- **Pasos manuales**: los hizo un agente con un navegador automatizado, sobre `npm run dev` y una base de datos
  temporal con la demostración del 22 de diciembre de 2026. No sustituyen la revisión de una persona.
- **SC-005**: la carga más lenta de la agenda tardó 627 ms a 1366 px y 288 ms a 360 px, con 10 mediciones en
  cada tamaño sobre los días con más citas.
- **SC-003 y SC-004**: pendientes. Falta la prueba con personas de recepción (T069).

### 23 de diciembre de 2026, enmienda RN9

Mismo equipo, con poca memoria libre (alrededor de 1 GB) y otras aplicaciones abiertas.

| Comprobación | Resultado |
|---|---|
| `npm run verificar` | Correcto |
| Pruebas de `npm test` | 255 correctas, ejecutadas en dos partes: 232 y, sin otra carga, 23 de simultaneidad |
| `npm run test:e2e` | 106 correctas en una sola ejecución |

- **SC-005**: la carga más lenta de la agenda tardó 526 ms a 1366 px y 235 ms a 360 px, con 10 mediciones en
  cada tamaño.
- **Falta de memoria**: con menos memoria libre, una ejecución anterior tuvo 14 fallos, sobre todo por esperas
  agotadas. El recorrido solo con teclado a 360 px falló tres veces antes de pasar, sin cambios en el código.
  Conviene cerrar otras aplicaciones antes de lanzar los recorridos.
