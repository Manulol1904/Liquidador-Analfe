# Prompt para Cursor: recomendaciones de gerencia en el liquidador (octubre 2026)

> Pega todo este texto en Cursor (modo Agent), abierto en la carpeta `liquidador-web`.

---

## 0. Rol y forma de trabajo

Eres el desarrollador del liquidador de compensación variable de ANALFE (app web local en HTML/CSS/JS con módulos ES, sin backend). Vas a implementar **6 piezas nuevas de transparencia y control** que pidió gerencia. Trabaja **por fases pequeñas**. Al terminar cada fase, corre las verificaciones de la sección 6 y muéstrame el resultado antes de pasar a la siguiente. Si algo no está claro, **pregunta antes de suponer**. No inventes reglas de la política.

Escribe en español, con lenguaje simple y el resultado primero.

## 1. Contexto

- El liquidador calcula la compensación variable con la política nueva **PCV-COM-001** (score = Σ peso × cumplimiento, tope de indicador 120 %, Congreso 100 %, curva de pago con mínimo de 80 puntos, factor de margen Edu/AT <10 % → 0, 10–20 % → 90 %, >20 % → 100 %). También calcula la **política anterior** (tramos sobre producción CANCELADA + Misión en unidades × `mision.valorFacturaAnterior`). En el **periodo de transición** (`parametros.transicion` / `periodo.transicionDesde..transicionHasta`, oct–dic 2026) se paga el mayor entre anterior y nueva (`transicion` en `liquidarComercial`, `js/calculos.js`).
- Existe un **escenario de Misión Internacional** protegido con clave (`js/escenarios.js`, `js/vista_escenarios.js`, `js/candado.js`, `js/clave_escenarios.js`). Hoy aplica el factor (`escenarios.misionInternacional.factor = 0.1`) **solo a la ejecución** de Misión en la política nueva, sobre una COPIA de los parámetros (`parametrosEscenarioMision`). La meta de Misión no cambia.
- Gerencia pidió, antes de pagar octubre:
  1. Cumplir las reglas de transición y pagar a tiempo lo **no controvertido**.
  2. Sustentar con la política la propuesta de aplicar el 10 % **a la meta y a la ejecución** de Misión (aclarando que ajustar la meta no implica reducir en igual proporción las ventas realizadas).
  3. Un **comparativo consolidado** de todo el equipo: política anterior, nueva, escenarios de Misión e impacto en el valor efectivo a pagar.
  4. Explicar los **criterios y supuestos**: puntajes neutrales, ventas con margen pendiente de validación, etc.
  5. Identificar lo que requiere **definición adicional o posible reliquidación**, **sin adoptar cambios metodológicos no validados**.
  6. Revisar los resultados definitivos **antes del pago**, separando el pago oportuno de la validación integral de la herramienta.

### Regla de oro (gerencia)

**No se adopta ninguna modificación metodológica que no haya sido validada.** Todo lo que agregues es **visualización, explicación, control o escenario comparativo**. La liquidación oficial (`liquidarMes`, `liquidarComercial`, `metodosDirector`, `liquidarBtl`, política anterior y transición) **no cambia su resultado**. Los escenarios de Misión **no alteran el pago oficial**. Si para algo crees que hay que cambiar un cálculo, **no lo hagas**: descríbelo en el reporte final como "propuesta pendiente de aprobación".

## 2. Restricciones (obligatorias)

1. **Cifras base de octubre 2026 no se mueven**: total sin BTL **$20.955.594**; director **$3.663.850** (score 70,23). Las pruebas sintéticas que fijan resultados deben seguir dando exactamente lo mismo.
2. **Todos los tests actuales siguen en verde** (`npm test`, unos 70) y cada pieza nueva trae sus propios tests en `pruebas/` con datos sintéticos (`pruebas/fixtures/equipo_sintetico.mjs` y los `*_sintetico.xlsx`), que imiten la forma descrita en la sección 4b: nombres de hoja con espacio final, columna extra con encabezado fecha, filas de subtotal sin asesor, Misión con una NO CANCELADA y BTL en Facturacion y en su hoja.
3. **Sin valores quemados**: todo umbral, tasa, factor, texto de norma, lista de supuestos o rol que decide va en `js/parametros.js` (`PARAMETROS_INICIALES`) o en un archivo de textos, y se edita en Parámetros cuando aplique. `pruebas/sin_hardcode.test.mjs` debe seguir pasando (amplíalo si hace falta).
4. **Amarillo = editable** (usa las clases/tokens existentes de `css/tokens.css` y `css/estilos.css`; no crees una paleta nueva).
5. Toda vista y todo Excel nuevo lleva la etiqueta **"Simulación. No es un pago oficial."** (mismo estilo que `js/exportar.js` y `js/vista_escenarios.js`).
6. **Visual profesional y coherente** con lo existente: mismas tarjetas, tablas (`js/ui_tablas.js`), tipografía y espaciado; nada amontonado; resultado primero y detalle desplegable. Revisa a 1366 px y a 800 px de ancho.
7. **Privacidad**:
   - No leas `privado/`, `datos/encabezados_comerciales.json` ni ningún archivo con datos reales. Respeta `.cursorignore`.
   - No pongas nombres, documentos, salarios ni montos reales en código, tests, comentarios ni ejemplos.
   - `pruebas/sin_datos_personales.test.mjs` debe seguir pasando.
   - El **Excel individual de cada comercial** (`js/exportarIndividual.js`) solo puede contener **su propia** información. El consolidado del equipo, los supuestos con montos por persona y el registro de pendientes **no** van en los Excel individuales; solo en vistas/exportes para Manuel, su jefe y el equipo financiero.
   - La app no hace peticiones de red.
8. **El escenario de Misión sigue detrás de la clave existente** (`js/candado.js` + `js/clave_escenarios.js`). Cualquier vista o exporte que muestre escenarios de Misión también queda bloqueado sin clave. No cambies el mecanismo (PBKDF2-SHA-256, 600k iteraciones), no generes ni escribas claves, no toques `js/clave_escenarios.js`.
9. **No hagas commit, push ni cambies la historia de git.** No borres archivos existentes. Manuel revisa y hace commit.
10. Mantén el empaquetado: `node herramientas/empaquetar.mjs` debe seguir generando un solo HTML que funciona con doble clic (file://), sin fetch.

## 3. Antes de empezar: la prueba de cifras reales

Hoy `pruebas/cifras_reales.test.mjs` (que usa `privado/` en el PC de Manuel) falla: da **$24.344.258** en vez de **$20.955.594**; toda la diferencia (≈ +$3,39 M) está en un solo comercial (C1). La sospecha es un cambio en `privado/encabezados_comerciales.json`.

**Tú NO investigues esto** (no puedes leer `privado/`). Instrucciones:
- No modifiques `pruebas/cifras_reales.test.mjs` ni `herramientas/verificar_cifras_navegador.mjs`, ni sus expectativas.
- No cambies cálculos para "hacerla pasar".
- Si al correr `npm test` esa prueba falla con la misma diferencia, repórtalo como "falla preexistente, fuera de alcance" y sigue. Si la diferencia **cambia** después de tus cambios, detente y avísame: significaría que tocaste un cálculo.
- Si en este equipo no existe `privado/`, la prueba se **omite** (skip) con su motivo: eso es normal, no la "arregles".
- Manuel lo diagnosticará aparte.

## 4. Mapa del código (dónde tocar)

- `js/calculos.js`: motor. `liquidarMes`, `liquidarComercial` (devuelve `score`, `puntos`, `neutrales`, `faltantes`, `avisos`, `pagoNuevo`, `pagoAnterior`, `anteriorTramos`, `transicion {esquema, pagada}`, `pagoAjustado`, `ventas`, `metas`, `mision`), `metodosDirector`, `liquidarBtl`, `produccionMisionNueva`, `factorMisionPoliticaNueva`, `produccionAnterior`, `produccionTotalMes`, `esCancelada`, `cuentaEstadoFacturaAnterior` y `estadoPermiteMisionAnterior` (leen los selectores nuevos `anterior.facturasEstado` / `anterior.misionEstado`: "cancelada" | "todas", solo política anterior), `clasificarProducto`, `ventaEduAtReconocida`, `bandaMargen`. **Solo lectura de resultados; no cambies fórmulas.** Puedes agregar funciones puras nuevas que lean resultados (mejor en módulos nuevos).
- `js/escenarios.js`: `configMision`, `parametrosEscenarioMision`, `compararLiquidaciones`, `compararEscenarioMision`. Aquí se agrega la segunda variante de Misión.
- `js/vista_escenarios.js`: pestaña protegida "Comparación de escenarios" (`pintarEscenarios`, `exportarComparacion`).
- `js/parametros.js`: `PARAMETROS_INICIALES` (incluye `estados.cuentan = ["CANCELADA"]`, `carga.hojasIgnoradas`, `hojas`, `clasificacion`, `anterior.facturasEstado`, `anterior.misionEstado`), formulario (`htmlFormulario`, `htmlEscenarios`, `tarjetaParam`, `campo`), `asegurarPeriodo`, guardado en navegador, importar/exportar JSON. Toda clave nueva debe tener valor por defecto y migrar configuraciones guardadas viejas sin romperse.
- `js/vistas.js`: Equipo, ficha del comercial, director, BTL (`liquidacionVista`, `pintarVistas`).
- `js/main.js`: riel de pasos y paneles (`HASH`, `REQUIERE_FACTURACION`, `mostrarPanel`). Si agregas pestañas, regístralas aquí y en `index.html`.
- `js/carga.js`: lectura de archivos (`armarFacturacionDesdeLibro`, `leerDetalleProduccion`, `leerControlHoja4`, `advertenciasFacturacion`, `advertenciasEventos`, `indiceSugerido`, `fechaEnMes`).
- `js/exportar.js` (Excel del equipo), `js/exportarDirector.js`, `js/exportarIndividual.js` + `js/excel/` (individual, una persona).
- `js/candado.js`, `js/clave_escenarios.js`: clave de escenarios (no tocar). `herramientas/clave_escenarios.mjs` la escribe Manuel; tú no lo ejecutes.
- `js/equipo.js` y `datos/`: datos del equipo, **excluidos por `.cursorignore`**. No los abras ni los importes en tests; usa `pruebas/fixtures/equipo_sintetico.mjs`.
- `herramientas/verificar_cifras_navegador.mjs` (prueba de cifras reales) y `herramientas/anonimizar_pruebas.mjs`: no tocar.
- `herramientas/empaquetar.mjs`: genera el HTML único (`docs/liquidador.html` / `dist/`).
- `pruebas/*.test.mjs`: `node --test` (incluye `anterior_estados.test.mjs`, el más reciente: selectores de estado de la política anterior).
- Archivos de respaldo como `js/parametros.js.antes_v16` y `css/estilos.antes_v22.css`: no los edites ni los importes.

## 4b. Estructura real de los archivos que se cargan (sin datos)

Esto describe **solo la forma** de los archivos reales de octubre. No los abras (están excluidos por `.cursorignore`). Construye los fixtures sintéticos con esta misma forma, con nombres inventados y montos inventados.

**A. Informe de producción / facturación nacional** ("FACTURACION A NIVEL NACIONAL … MES DE OCTUBRE.xlsx", unos 70 KB). Se carga en la zona Producción.
- Hojas, en este orden: `"Facturacion "`, `"Misión Int. "`, `"BTL "`, `"Hoja2"` (vacía), `"Anuladas"` y `"Auxiliar "` (oculta). **Varios nombres terminan en espacio** y "Misión" lleva tilde: compara siempre con `normalizar()` y `trim`.
- **No trae Hoja4** en este archivo. El control "✓ cuadra con Hoja4" no aparecerá. Eso no es un error; debe verse como "Sin Hoja4 de control" (informativo) y entrar al registro de pendientes como "cuadre no verificado".
- Facturacion, Misión Int., BTL y Anuladas usan el **mismo encabezado en la fila 1**: `FACTURA, NIT, ENTIDAD, ASESOR, GRUPO, SUBGRUPO, SERVICIO, CANTIDAD, BASE, IVA, VALOR TOTAL, FECHA FACTURACION, FECHA DE PAGO, DIAS EN MORA, ESTADO, OBSERVACION`, más **una última columna cuyo encabezado es una fecha** (celda tipo fecha, no texto; en Misión trae notas de texto). Esa columna no se debe mapear a ninguna clave.
- Tipos: FACTURA/NIT/ENTIDAD/ASESOR/GRUPO/SUBGRUPO/SERVICIO = texto; **SERVICIO es la cuenta** (texto con prefijos 41601…, 27209… anticipos, 41707…, 41600…, 41703… Misión, 41702… BTL); BASE/IVA/VALOR TOTAL = número; FECHA FACTURACION = fecha real; ESTADO = texto. Todas las fechas de facturación son del mes cargado.
- **Valores de ESTADO reales**: solo `CANCELADA` y `NO CANCELADA` (en Facturacion, Misión y BTL hay de los dos; en Anuladas todas dicen `NO CANCELADA`). **`ANULADA` no aparece como estado**: las anuladas se reconocen **por la hoja** "Anuladas", que se ignora por `carga.hojasIgnoradas`. Por eso `estados.conocidos` debe ser `["CANCELADA", "NO CANCELADA"]` (parametrizable) y cualquier otro valor es aviso.
- GRUPO en Facturacion: EDUCACION, ASISTENCIA TECNICA, JORNADA ANALFISTA y **también BTL** (hay líneas BTL dentro de Facturacion **y** en la hoja BTL). Misión Int.: solo MISION INTERNACIONAL. BTL: solo BTL. Anuladas: EDUCACION y ASISTENCIA TECNICA.
- **Filas de total sin rótulo**: al final de Facturacion, Misión Int. y BTL hay filas con BASE pero **sin ASESOR ni FACTURA** (subtotales de Excel). Hoy se descartan por "asesor vacío". También hay filas totalmente vacías intercaladas.
- Detalles de tipo: CANTIDAD trae algunas celdas en texto en Facturacion; en la hoja BTL, FECHA DE PAGO viene como texto. DIAS EN MORA casi siempre está vacía.
- Este archivo no trae duplicados exactos, BASE negativa, BASE en texto ni fecha de facturación en texto. Aun así, valida esos casos: el archivo actualizado con más canceladas puede traerlos.

**B. Informe de eventos / márgenes** ("10-Informe de Eventos.xlsx", unos 7,4 MB). Se carga en la zona Márgenes de eventos y se lee la hoja `PRODUCTOS`.
- Libro grande con **más de 40 hojas**: PRODUCTOS, PRODUCTOS DISTRIBUCION (mismas columnas base, otra distribución de costos), TD PRODUCTOS, TD PRODUCTOS SIN PRORRATEO, PREMISAS, ANEXOS, MENU, tablas dinámicas por mes, informes regionales, evolutivos y otras, varias ocultas. **Solo PRODUCTOS** alimenta el liquidador. `PRODUCTOS DISTRIBUCION` se parece mucho y no debe elegirse por accidente: la búsqueda de hoja (en `js/carga.js`, la que hace `normalizar(nombre) === "productos" || …includes("producto")`) debe preferir la coincidencia **exacta** antes que la parcial, y si hay más de una candidata debe avisar.
- Encabezado de PRODUCTOS en la fila 1: `MES, MES DE ANALISIS, #, GRUPO, SUB GRUPO, CUENTA, PRODUCTO, DETALLE, FONDO, ASESOR, REGIONAL, FACTURA, COMISION -PRODUCCION, INGRESO, #, PROVEEDOR, SERVICIO, COSTO, COSTOS GENERALES … %, …, COSTO 2, COSTOS GENERALES PRORRATEO COMISIONES, COSTO TOTAL`.
- **La columna `#` está duplicada**: la primera es el número de evento y la segunda la del proveedor. El evento es la **primera** `#`; no rompas esa regla.
- MES es **texto con el nombre del mes** (ENERO … OCTUBRE); el libro trae todo el año acumulado. CUENTA es número (en la facturación es texto). Una parte importante de las filas no tiene ASESOR ni FACTURA (costos y líneas de proveedor).
- GRUPO: EDUCACION, ASISTENCIA TECNICA, CONGRESO, BTL, MISION INTERNACIONAL.
- **Hay INGRESO negativo** en decenas de filas del año (notas crédito o ajustes). Hoy no tienen trato especial: avisa cuántas hay en el mes y cuánto suman.

**C. Encabezados de comerciales** (`encabezados_comerciales.json`, unos 25 KB; solo en el PC, nunca en el repo ni en Cursor).
- Claves de primer nivel: `_aviso, version, mes, _uso, comerciales, director, equipo`.
- `comerciales[]` (8 entradas): `nombre, nombreOficial, documento, cargo, basico, oportunidad, referenciaMercado{tipo,nombre,valor}, control{imr,ingresoMaximo}, fuentes{…}` y, en algunos, `aplicaDesde, comparaEsquemaAnterior, pendientes`.
- `director`: lo mismo más `historico{variablePromedio,ingresoNormalizado}`, `nivel`, `pendientes[]` y `fuentes`.
- `equipo`: `{ director{nombre,nombreCorto,basico,oportunidad}, btlEventos[], comerciales[] }`. Cada comercial trae `metas{"2026-10","2026-11","2026-12"}`, `anteriorMes{…}`, `baseSocialInicial, ingresos, retiros, satisfaccion, serfiscal, ofertasAprobadas, primerasVentas, innovacionAcumuladaTrimestre, diasTrabajados, diasMes, activoDesde, tieneEsquemaAnterior, btlPagadoAnio`…
- **Úsalo así**: los campos `pendientes` y `fuentes` son insumo directo para las Piezas 4 y 5. Lee solo si existen y cuántos son; **nunca muestres su contenido personal** en vistas de equipo ni en exportes individuales de otra persona. Los campos vacíos o `null` de satisfaccion/serfiscal/innovación son los que hoy producen puntaje neutral.

## 5. Las 6 piezas

Para cada pieza: implementa, agrega tests y cumple los criterios de aceptación.

### Pieza 1: Pagable ya vs. pendiente (por comercial y director)

**Qué**: en cada liquidación separar el **valor no controvertido** (se puede pagar ya) del **valor sujeto a definición** (queda retenido hasta que alguien decida).

**Cómo** (sin cambiar el pago oficial):
- Crea un módulo nuevo, p. ej. `js/control_pago.js`, con una función pura `clasificarPago(liquidacion, parametros, entradas)` que, para cada persona, devuelva `{ oficial, noControvertido, sujetoADefinicion, motivos: [...] }`.
- `oficial` = `transicion.pagada` (o `pagoAjustado` si hay ajuste), exactamente como hoy.
- Un **motivo de controversia** es cualquier supuesto pendiente que afecte a esa persona. Defínelos en parámetros, p. ej. `control.supuestosPendientes`: margen Edu/AT sin validar, BTL sin utilidad presupuestada, meta de Misión, tope/regla del director, datos faltantes del encabezado, ajuste manual. Cada uno con `activo`, `descripcion`, `quienDecide` y la **variante conservadora** a recalcular.
- `noControvertido` = el **menor** pago entre la liquidación oficial y las variantes conservadoras de los supuestos activos que afectan a esa persona. Cada variante se recalcula con el MISMO motor (`liquidarMes`) sobre una **copia** de parámetros/entradas, igual que hace `js/escenarios.js`. `sujetoADefinicion` = `oficial − noControvertido`.
- Si el pago es `null` (pendiente por faltantes), todo queda en "sujeto a definición" con el motivo.
- Esta es una **propuesta de presentación** para que gerencia decida qué pagar. Rotúlalo así en pantalla.

**Dónde se ve**: en Equipo, una tarjeta resumen arriba con **dos totales grandes** ("Se puede pagar ya" y "Pendiente de definición"), más la columna por persona. En la ficha del comercial, una línea con su desglose y los motivos.

**Aceptación**:
- La suma `noControvertido + sujetoADefinicion` = pago oficial, por persona y en total.
- Con todos los supuestos inactivos, `sujetoADefinicion = 0` y el total sigue siendo $20.955.594 en datos reales (con datos sintéticos, igual al total oficial del fixture).
- Tests: un comercial con margen pendiente, uno con BTL sin utilidad, uno sin pendientes y el director.

### Pieza 2: Transición visible

**Qué**: tabla por persona que muestre cómo se aplicó la regla de transición.

**Columnas**: Persona (en vistas de equipo) · Pago política anterior · Pago política nueva · Esquema pagado (anterior/nueva/pendiente) · Valor pagado · **Por qué** (texto generado: "En transición (oct–dic 2026) se paga el mayor: anterior $X ≥ nueva $Y") · **Regla** (numeral de la política, tomado de parámetros, p. ej. `textosPolitica.transicion = { numeral: "…", texto: "…" }`; si Manuel no ha llenado el numeral, mostrar "Numeral por confirmar" en amarillo y editable).
- Indicar si el mes está dentro o fuera del periodo (`inicioTransicion`/`finTransicion`).
- Indicar que el BTL anterior **no** entra a la transición mientras `anterior.btlEntraTransicion` sea `false` (dato leído de parámetros, no texto fijo).

**Aceptación**: la columna "Valor pagado" coincide al peso con `transicion.pagada` de cada persona; tests con un caso anterior > nueva, uno nueva > anterior, uno sin esquema anterior y uno fuera del periodo.

### Pieza 3: Comparativo consolidado del equipo

**Qué**: una vista (y su Excel) con **todos** los comerciales y el director, con totales.

**Columnas por persona**:
1. Pago política anterior.
2. Pago política nueva (oficial, Misión al 100 % de lo producido: `mision.factorPoliticaNueva = 1`).
3. Valor oficial a pagar (transición).
4. **Escenario A**: Misión al 10 % **solo en la ejecución** (el actual, `escenarios.misionInternacional`).
5. **Escenario B (nuevo)**: Misión al 10 % **en la meta y en la ejecución**.
6. Para A y B: score, pago nueva, esquema que ganaría en transición, valor efectivo que se pagaría, y **diferencia contra el valor oficial**.
7. Fila de **totales** del equipo y del director.

**Escenario B**:
- Agrégalo en `PARAMETROS_INICIALES.escenarios` como bloque nuevo, p. ej. `misionMetaYEjecucion: { factorEjecucion: 0.1, factorMeta: 0.1, aplicaA: "politicaNueva" }`, editable en Parámetros › Escenarios (amarillo).
- Implementa `parametrosEscenarioMisionMetaYEjecucion(parametros)` en `js/escenarios.js`: copia los parámetros, pone `mision.factorPoliticaNueva = factorEjecucion` y multiplica por `factorMeta` la meta de Misión del mes de cada comercial (`comerciales[i].metas[mes].mision`) **en la copia**.
- Para el director, la meta de Misión (`director.porMes[mes].metaMisionReferencia` / `metaMisionEquipo`) se escala con un parámetro aparte (`aplicaMetaDirector: true|false`). Muestra en pantalla qué opción está activa, como supuesto pendiente de confirmar.
- Generaliza `compararEscenarioMision` para N escenarios **sin cambiar** el resultado del escenario A (su test `pruebas/escenario_mision.test.mjs` debe seguir igual).
- La política anterior **no** se toca en ningún escenario.

**Sustento (pedido 2 de gerencia)**: junto al comparativo, un bloque de texto editable (`textosPolitica.misionEscenarioB`) con los numerales de la política que Manuel cite, y la aclaración: "Ajustar la meta no implica reducir en igual proporción las ventas realizadas; el escenario solo cambia cuánto pesa Misión dentro del indicador de ventas." Tú **no redactes** el sustento normativo: deja el espacio con "Por completar: numeral de la política" en amarillo.

**Seguridad**:
- Las columnas de escenarios (4 a 6) solo aparecen con la clave desbloqueada. Sin clave, el comparativo muestra solo anterior, nueva y oficial, con un aviso "Escenarios protegidos".
- Exportable a Excel (hoja "Comparativo") con la etiqueta de simulación, la fecha y el estado de revisión (Pieza 6). Usa C1..C7 solo en tests; en la app usa los nombres de parámetros.
- Nunca en los Excel individuales.

**Aceptación**:
- Con factores = 1, A y B dan exactamente la oficial (diferencia 0).
- Con B y `factorMeta = factorEjecucion`, el cumplimiento de Misión de cada comercial es igual al de la oficial (salvo topes), lo que demuestra que la meta y la ejecución se escalan juntas. Agrega un test de esto.
- Los totales cuadran por suma.

### Pieza 4: Pestaña "Supuestos y criterios"

**Qué**: una pestaña (y una hoja exportable) que liste **cada supuesto y criterio** que usa la herramienta, con su **valor vigente leído de parámetros** y su **fuente**: numeral de la política, o la marca "Supuesto (pendiente de validar)".

**Contenido mínimo** (generado desde parámetros, nada escrito a mano):
- **Puntajes neutrales**: SERFISCAL sin dato → peso completo (neutral); satisfacción sin dato → peso completo; innovación sin ofertas ni primeras ventas → peso completo; base social en el primer mes sin base inicial → neutral. Indica cuántas personas tienen neutral en el mes y en qué indicador.
- **Ventas con margen pendiente**: hoy, si el evento no tiene margen, la BASE Edu/AT se reconoce al 100 % (`margen.factorPorDefecto = null` → 1). Muestra el valor reconocido sin margen validado, por persona y total.
- Factor de margen (umbrales y factores), curva (mínimo y anclas), topes (`topeIndicador` 120 %, `topeCongreso` 100 %, `topeProducto`), pesos.
- Misión: `valorFacturaAnterior` ($1M por unidad en la anterior), `factorPoliticaNueva` oficial (100 %), factores de los escenarios (solo visibles con clave).
- BTL anterior: `anterior.tasaBtl` (3,80 %, **supuesto**), `btlEntraTransicion = false`, BTL fuera de la producción anterior.
- Estados que cuentan (`estados.cuentan`) y los selectores de la política anterior (`anterior.facturasEstado`, `anterior.misionEstado`; si alguno está en "todas", marcarlo como **supuesto pendiente de validar**, porque hace que NO CANCELADA cuente en la anterior), hojas ignoradas, fecha que manda (facturación, no pago), transición (periodo y regla del mayor), regla del 100 % y tope del director.
- Cada fila: Criterio · Valor vigente · Fuente (numeral / "Supuesto") · Quién lo valida · Estado (Validado / Pendiente).

**Datos**: crea `parametros.criterios` (o un archivo de textos) con `fuente`, `numeral`, `validado` y `quienValida` por clave. Los valores salen siempre de los parámetros vivos. Los campos `numeral` y `validado` son editables (amarillo).

**Aceptación**: cambiar un parámetro cambia el valor mostrado sin tocar el código; test que verifique que cada clave numérica de `PARAMETROS_INICIALES` relevante aparece en la tabla de supuestos.

### Pieza 5: Registro de pendientes y posibles reliquidaciones

**Qué**: una lista **generada automáticamente** al liquidar, con columnas: Caso · Persona afectada · Impacto estimado ($, recalculado con copia de parámetros cuando se pueda, o "No estimable" con el motivo) · Quién decide · Estado · Acción sugerida.

**Fuentes de casos** (todas desde datos y resultados, nada fijo):
- `faltantes` y `avisos` de cada `liquidarComercial` (meta faltante, base social faltante, % comisión, factura sin fecha, producto sin clasificar…).
- Eventos BTL del mes sin utilidad presupuestada o sin liquidación (`btlArchivos.faltantes`) → pago $0 pendiente.
- Ventas Edu/AT sin margen validado (de la Pieza 4).
- Meta de Misión (escenario B pendiente de decisión), tope y regla del 100 % del director, tasa BTL anterior (supuesto).
- Encabezado incompleto (p. ej. falta documento): solo "dato faltante", sin mostrar el dato.
- Avisos de carga de la sección 5.1 (abajo).

**Exportable** (hoja "Pendientes" del Excel de equipo/director). Nunca en individuales.

**Aceptación**: tests con fixtures que generen cada tipo de caso; sin casos, se muestra "Sin pendientes para este mes" en verde.

#### 5.1 Validaciones del archivo de producción (solo avisos; NO cambian resultados)

En `js/carga.js` (en `advertenciasFacturacion` o una función nueva) agrega **avisos visibles** al cargar, que también alimentan la Pieza 5. Primero van los riesgos que **sí aparecen en el archivo real de octubre**:
- **Misión con NO CANCELADA**: la hoja Misión Int. trae al menos una línea NO CANCELADA. `produccionMisionNueva` **no mira el estado**, así que hoy esa línea **suma** en la política nueva (la anterior sí la filtra con `anterior.misionEstado`). Aviso con conteo y BASE afectada, y caso en el registro de pendientes: "definir si Misión NO CANCELADA cuenta en la política nueva".
- **Líneas BTL dentro de la hoja Facturacion** y además en la hoja BTL: avisa cuántas hay en cada lugar y si alguna factura aparece en ambas (posible doble conteo en el BTL anterior o en el ingreso de ejecución).
- **Sin Hoja4**: aviso informativo "No se pudo verificar el cuadre con Hoja4".
- **Filas de subtotal sin asesor** (BASE sin ASESOR ni FACTURA): informa cuántas se descartaron y su suma. Si alguna vez traen ASESOR "Total" o similar con estado CANCELADA, aviso fuerte, porque inflarían el total del director.
- **Selector `anterior.facturasEstado = "todas"`**: si está activo, aviso fuerte en Cargar y en la Pieza 4, porque cambia la producción anterior. Recuerda también que la hoja Anuladas tiene estado NO CANCELADA: debe seguir ignorada por nombre de hoja; avisa si sus facturas aparecen también en Facturacion.
- **Columna extra con encabezado tipo fecha** al final de cada hoja: verifica que no se mapee a FECHA y avisa si se intenta.
- **CANTIDAD en texto** (pasa en Facturacion) y **FECHA DE PAGO en texto** (pasa en la hoja BTL): conteo informativo. En la hoja Misión, CANTIDAD alimenta la política anterior, así que ahí el aviso es fuerte.
- **PRODUCTOS con INGRESO negativo** en el mes y **más de una hoja candidata "producto"** (PRODUCTOS / PRODUCTOS DISTRIBUCION): avisos de la sección 4b.

Además, para el archivo actualizado (pueden aparecer aunque hoy no estén):
- **Estados desconocidos**: valores de ESTADO fuera de `estados.conocidos` = `["CANCELADA", "NO CANCELADA"]` (parametrizable), con conteo. Incluye `ANULADA` si llega a aparecer dentro de Facturacion o Misión.
- **Más de una columna que empiece por "ESTADO"**, o columna de estado sin elegir: aviso fuerte (hoy deja todo en 0 sin avisar).
- **Líneas duplicadas** (misma factura + asesor + servicio + base) dentro de Facturacion o de Misión.
- **BASE negativa** (notas crédito): cuántas hay y cuánto suman.
- **BASE en texto** ("$ 2.000.000") o **fecha de facturación en texto** ("15/10/2026"): cuántas filas quedan en 0 o se descartan.
- **Hoja copia de Misión** con otro nombre (se sumaría dos veces) y **fechas de facturación fuera del mes**.

Las siguientes **correcciones de cálculo** NO las apliques. Déjalas listadas en el reporte final como "propuesta de corrección, requiere aprobación de Manuel", con el impacto que tendrían en los fixtures sintéticos:
- en `produccionMisionNueva`, contar solo los estados de `estados.cuentan` (hoy suma también NO CANCELADA o ANULADA de la hoja Misión);
- leer solo hojas de Misión reconocidas;
- excluir el asesor "Total" del total del director;
- aceptar BASE y fechas en texto;
- elegir la hoja `PRODUCTOS` por coincidencia exacta antes que parcial.

Si quieres, déjalas implementadas detrás de un parámetro **apagado por defecto** (`correccionesPropuestas.*: false`). Con todo apagado, ningún resultado puede cambiar (debe haber un test que lo compruebe).

### Pieza 6: Estado de revisión antes del pago

**Qué**: un control "Estado de la liquidación" con tres valores: **Borrador** (por defecto) / **Revisado** / **Aprobado para pago**. Campos: revisor (texto), fecha (automática al cambiar), observación. Va en parámetros del mes (p. ej. `revision.porMes[mes]`), editable (amarillo), y se guarda con el resto.

- Se ve en la barra superior o en Equipo como una insignia clara.
- **Todas las exportaciones** (equipo, director, comparativo, supuestos, pendientes e individuales) llevan en el encabezado: estado, revisor y fecha, más "Simulación. No es un pago oficial." En los individuales va solo estado y fecha, sin nombres de otros.
- Si el estado es Borrador, los Excel muestran una marca visible "BORRADOR – no usar para pago".
- Cambiar cualquier parámetro o recargar archivos después de "Aprobado" devuelve el estado a **Borrador** con aviso. El mecanismo de huella es tu elección, pero debe quedar explicado y tener test.
- No es una firma digital: dilo en la interfaz con una frase corta.

**Aceptación**: tests de transición de estados y de que la marca aparece en los exportes generados en test.

## 6. Orden de implementación y verificación

Fases pequeñas. Después de **cada** fase:
1. `npm test` (todo verde salvo `cifras_reales` si ya fallaba igual; ver sección 3).
2. `node herramientas/empaquetar.mjs`: debe generar el HTML sin errores. Ábrelo con datos sintéticos (doble clic) y revisa que no haya errores de consola ni peticiones de red.
3. Revisión visual a 1366 px y 800 px de las pestañas tocadas, más Equipo, ficha, director y Cargar (que no se hayan movido).
4. Un resumen corto de lo hecho y lo que sigue.

Fases sugeridas:
- **F0**: lectura del código, plan detallado por archivo y lista de claves nuevas de parámetros con su migración. No escribas código hasta que confirme.
- **F1**: Pieza 4 (Supuestos), porque las demás la reutilizan.
- **F2**: Pieza 2 (Transición visible).
- **F3**: Pieza 5.1 (avisos de carga) y Pieza 5 (Registro de pendientes).
- **F4**: Pieza 1 (Pagable ya vs. pendiente).
- **F5**: Pieza 3 (Comparativo + Escenario B, tras la clave).
- **F6**: Pieza 6 (Estado de revisión) y exportes.
- **F7**: pase final de estilo, accesibilidad (foco, contraste, `aria`), textos y empaquetado.

## 7. Qué reportarme al final

1. Lista de archivos creados y modificados, con una línea por cada uno.
2. Claves nuevas de parámetros, con su valor por defecto y cómo migran configuraciones guardadas.
3. Tests: cuántos había, cuántos hay ahora, nombres de los nuevos y el resultado de `npm test` completo (y el estado de `cifras_reales`).
4. Confirmación explícita de que el total oficial y el del director **no cambiaron** (en fixtures sintéticos al peso; en reales lo verifica Manuel).
5. Capturas (solo con datos sintéticos) de cada vista nueva a 1366 px.
6. **Propuestas que requieren aprobación** (correcciones de la sección 5.1 y cualquier otra), con su impacto en fixtures.
7. **Preguntas abiertas** para gerencia/Manuel (numerales de la política, meta de Misión del director en el escenario B, variantes conservadoras de la Pieza 1, etc.).
8. Confirmación de que no hiciste commit/push, no leíste `privado/` y no tocaste `js/clave_escenarios.js`.
