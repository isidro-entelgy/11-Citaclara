# Constitución de CitaClara

CitaClara es un gestor de citas para clínicas y consultas pequeñas: fisioterapia, nutrición y
podología. Nace con desarrollo guiado por especificaciones (SDD) y debe admitir varias features y
varios agentes trabajando en paralelo desde el primer mes.

En este documento, DEBE y NO DEBE expresan obligaciones sin excepción implícita.

## Principios fundamentales

### I. La spec va primero

- Todo comportamiento observable DEBE nacer de una spec aprobada en `specs/`.
- Todo cambio de comportamiento DEBE empezar corrigiendo su spec o creando una nueva, antes de
  tocar el producto.
- Cada spec DEBE tener un único propietario, registrado en `specs/MAPA.md`.

**Por qué**: con varios agentes en paralelo, la spec es el acuerdo común, y un propietario único
evita que dos personas o agentes cambien la misma regla en direcciones opuestas.

### II. Los números no admiten creatividad

- Todos los importes DEBEN cuadrar al céntimo, siempre: la suma de las partes coincide con el
  total en cualquier lugar donde se muestren.
- Toda fecha y toda hora DEBEN mostrarse de forma que una clínica española solo pueda
  interpretarlas de una manera.

**Por qué**: un céntimo descuadrado o una hora mal leída destruyen la confianza de la clínica y de
sus pacientes.

### III. El solape es el fallo capital

- Un profesional NO DEBE tener dos citas a la vez, jamás.
- La garantía DEBE mantenerse aunque dos reservas del mismo hueco lleguen en el mismo instante:
  como máximo, una prospera.
- Toda feature que escriba en la agenda DEBE incluir pruebas que intenten provocar un solape,
  también con reservas simultáneas.

**Por qué**: evitar el solape es la promesa básica del producto. Ningún plazo ni ninguna mejora
justifican ponerla en riesgo.

### IV. Simplicidad y cero alcance fantasma

- Ante dos soluciones que cumplan la spec, DEBE elegirse la más simple.
- NO DEBE construirse ni añadirse nada, sea funcionalidad o dependencia, sin una spec que lo
  justifique.

**Por qué**: lo que nadie pidió también hay que probarlo, mantenerlo y explicarlo.

### V. Demostrable con datos reproducibles

- El producto DEBE mantener datos de demostración deterministas: misma semilla, misma historia.
- Las cifras que citen las specs, los ejemplos y la analítica DEBEN proceder de esos datos, y
  cualquiera DEBE poder reproducirlas.

**Por qué**: un número que no se puede reproducir no sirve para acordar, comprobar ni enseñar nada.

### VI. Los tests acompañan a la spec

- Cada regla de negocio y cada criterio de aceptación relevante DEBE tener un test que lo
  referencie de forma explícita.
- La suite completa en verde es condición de merge.

**Por qué**: la referencia permite saber qué regla se ha roto cuando falla un test y qué tests hay
que revisar cuando cambia una regla.

### VII. Una interfaz clara y moderna

- Recepción DEBE poder usar el producto sin formación y sin manual.
- NO DEBE aparecer jerga técnica en pantalla, tampoco en los mensajes de error.
- El contraste y los tamaños DEBEN ser accesibles.
- La interfaz DEBE funcionar en el portátil de recepción y en el móvil de un paciente.

**Por qué**: recepción atiende a personas mientras usa la agenda; cada duda ante la pantalla la
paga quien está esperando.

### VIII. Español de España en todo

- La interfaz, los mensajes, las specs, la documentación y los datos de demostración DEBEN estar
  escritos en español de España.

**Por qué**: un solo idioma, el de las clínicas y sus pacientes, mantiene el mismo vocabulario
desde la spec hasta la pantalla.

## Alcance de esta constitución

Esta constitución fija principios de negocio y de calidad. NO DEBE contener decisiones técnicas: el
stack, los formatos y las estructuras se deciden en el plan de cada feature, que DEBE respetar
estos principios. La tecnología de la interfaz también se decide en el plan.

## Flujo de trabajo y condiciones de merge

Todo cambio de comportamiento sigue este orden: spec aprobada, plan, tareas, implementación y
merge. Un cambio solo puede integrarse si cumple todas las condiciones aplicables:

1. Su spec está aprobada y tiene un único propietario en `specs/MAPA.md`.
2. El comportamiento entregado coincide con la spec, sin añadidos.
3. Las reglas de negocio y los criterios de aceptación relevantes tienen tests que los referencian.
4. Si escribe en la agenda, incluye pruebas que intentan provocar un solape.
5. La suite completa está en verde.

Cuando un cambio necesite modificar una spec de otro propietario, DEBE acordarse con ese
propietario antes de implementarlo.

## Gobernanza

- **Autoridad**: esta constitución prevalece sobre cualquier otra práctica, spec o plan del
  proyecto. Si hay conflicto, se corrige la spec o el plan, o se enmienda la constitución; no se
  ignora el principio.
- **Enmiendas**: toda enmienda DEBE proponerse por escrito, con su motivo y su efecto sobre las
  specs vigentes, y DEBE aprobarla la persona responsable del producto antes de aplicarse.
- **Versionado**: MAYOR al eliminar un principio o redefinirlo de forma incompatible; MENOR al
  añadir un principio o sección, o ampliar sustancialmente su contenido; PARCHE para aclaraciones
  y correcciones que no alteran las obligaciones.
- **Cumplimiento**: cada plan DEBE comprobar su conformidad con estos principios antes de
  implementarse, y cada revisión DEBE volver a comprobarla antes del merge.

**Versión**: 1.0.0 | **Ratificada**: 2026-12-22 | **Última enmienda**: 2026-12-22
