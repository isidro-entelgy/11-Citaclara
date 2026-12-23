# Contrato: carga de la demostración

**Plan**: [../plan.md](../plan.md) | **Datos**: [../data-model.md](../data-model.md)

```text
npm run demo -- [--fecha AAAA-MM-DD] [--semilla TEXTO]
```

| Entrada | Valor por defecto |
|---|---|
| `--fecha` | Hoy en hora de Madrid |
| `--semilla` | `eleva` |
| `CLAVE_DEMO` (entorno) | Obligatoria en la primera carga; 16 caracteres como mínimo |

## Comportamiento

- **Primera carga**: crea Clínica Eleva y guarda su semilla y fecha de referencia.
- **Cargas posteriores**: usan la semilla y la fecha guardadas. Si se indican otras, se avisa de que no se
  aplican. No cambian la clave ni ningún dato existente.
- Todo ocurre en una transacción: se carga completo o no se carga nada.
- Las citas de las 8 semanas anteriores están cerradas y las de las 2 semanas siguientes, reservadas, con
  los volúmenes de FR-023 y FR-024. Las canceladas tienen el canal `recepcion` (RN9).
- Las citas que solaparían con otra existente se omiten y se cuentan en el resumen.
- Nunca toca los datos de otras clínicas.

## Salida

En español: fecha de referencia, semilla, elementos añadidos de cada tipo, citas omitidas y reparto de
estados del pasado. No muestra la clave. El código de salida es 0 si termina bien y 1 si falla.

## Reproducibilidad

Para una misma versión del generador, `semilla + fecha` determina todos los datos, incluidos los
identificadores. La huella de la clave depende además de `CLAVE_DEMO` y `CLAVE_SAL`, por lo que dos cargas
comparables deben usar los mismos valores.
