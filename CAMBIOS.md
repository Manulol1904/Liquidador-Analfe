# Cambios aplicados

## Resumen

- Se eliminó la dependencia de `js/equipo.js` en tiempo de ejecución: el arranque usa `equipo_vacio.js`.
- Se creó `.cursorignore` en la raíz, se reforzó `.gitignore` y se agregó `liquidador-web/privado/LEEME.md`.
- Se parametrizó el período con `periodo.meses`, `periodo.transicionDesde` y `periodo.transicionHasta`.
- Se agregó soporte para `director.porMes["AAAA-MM"]` con compatibilidad hacia los campos fijos anteriores en el primer mes del período.
- Se agregó `director.regla100BaseSocial` y el cálculo del director ya no fuerza `true`.
- Se agregaron parámetros para `canalNacional.alias`, `estados.cuentan` y `carga.hojasIgnoradas`.
- Se creó `liquidador-web/package.json` con `npm test`.
- Las pruebas dejaron de depender del equipo real y ahora usan fixtures sintéticos.

## Valor fijo → parámetro nuevo

| Valor fijo | Parámetro nuevo |
|---|---|
| Meses `2026-10`, `2026-11`, `2026-12` en UI y lógica | `periodo.meses` |
| Transición `desde/hasta` fija | `periodo.transicionDesde`, `periodo.transicionHasta` |
| Meta base social del director | `director.porMes[mes].metaBaseSocial` |
| Cierre base social del director | `director.porMes[mes].cierreBaseSocial` |
| Meta Edu/AT del director | `director.porMes[mes].metaEduAt` |
| Meta Misión de referencia del director | `director.porMes[mes].metaMisionReferencia` |
| Regla del 100 % del director en base social forzada | `director.regla100BaseSocial` |
| Alias `"Direccion Comercial"` | `canalNacional.alias` |
| Estado `"CANCELADA"` hardcodeado | `estados.cuentan` |
| Hojas ignoradas (`anulad`, `auxiliar`, `balance`, `hoja2`, `hoja3`, `hoja4`) | `carga.hojasIgnoradas` |
