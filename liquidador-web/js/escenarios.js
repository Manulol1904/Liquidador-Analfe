/**
 * Escenarios de comparación. No tienen fórmulas propias: corren el mismo motor (liquidarMes)
 * con una copia de los parámetros modificada. La liquidación oficial no se toca.
 */
import { liquidarMes } from "./calculos.js";

export const ESCENARIO_MISION = "misionInternacional";
export const ESCENARIO_MISION_META = "misionMetaYEjecucion";

/** Lee el bloque escenarios.misionInternacional. Factor inválido = null (el escenario queda pendiente). */
export function configMision(parametros) {
  const bloque = parametros?.escenarios?.[ESCENARIO_MISION] || {};
  const crudo = bloque.factor;
  const factor = crudo === null || crudo === undefined || crudo === "" ? null : Number(crudo);
  return {
    factor: Number.isFinite(factor) && factor >= 0 ? factor : null,
    aplicaA: bloque.aplicaA || "",
  };
}

/** Lee el bloque escenarios.misionMetaYEjecucion (Escenario B). */
export function configMisionMetaYEjecucion(parametros) {
  const bloque = parametros?.escenarios?.[ESCENARIO_MISION_META] || {};
  const fe = bloque.factorEjecucion === null || bloque.factorEjecucion === undefined || bloque.factorEjecucion === ""
    ? null
    : Number(bloque.factorEjecucion);
  const fm = bloque.factorMeta === null || bloque.factorMeta === undefined || bloque.factorMeta === ""
    ? null
    : Number(bloque.factorMeta);
  return {
    factorEjecucion: Number.isFinite(fe) && fe >= 0 ? fe : null,
    factorMeta: Number.isFinite(fm) && fm >= 0 ? fm : null,
    aplicaA: bloque.aplicaA || "",
    aplicaMetaDirector: bloque.aplicaMetaDirector === true,
  };
}

/** Copia de los parámetros con Misión ponderada en la política nueva. El esquema anterior no cambia. */
export function parametrosEscenarioMision(parametros) {
  const { factor, aplicaA } = configMision(parametros);
  if (factor === null) throw new Error("Falta el factor del escenario de Misión (Parámetros › Escenarios).");
  if (aplicaA !== "politicaNueva") throw new Error(`El escenario de Misión solo aplica a la política nueva (aplicaA = "politicaNueva"); llegó "${aplicaA}".`);
  const copia = structuredClone(parametros);
  if (!copia.mision || typeof copia.mision !== "object") copia.mision = {};
  copia.mision.factorPoliticaNueva = factor;
  return copia;
}

/**
 * Escenario B: Misión al factor en la ejecución y en la meta (política nueva, copia).
 * No toca el esquema anterior ni los parámetros oficiales.
 */
export function parametrosEscenarioMisionMetaYEjecucion(parametros, mes) {
  const cfg = configMisionMetaYEjecucion(parametros);
  if (cfg.factorEjecucion === null || cfg.factorMeta === null) {
    throw new Error("Faltan factorEjecucion / factorMeta del escenario B (Parámetros › Escenarios).");
  }
  if (cfg.aplicaA !== "politicaNueva") {
    throw new Error(`El escenario B solo aplica a la política nueva (aplicaA = "politicaNueva"); llegó "${cfg.aplicaA}".`);
  }
  const copia = structuredClone(parametros);
  if (!copia.mision || typeof copia.mision !== "object") copia.mision = {};
  copia.mision.factorPoliticaNueva = cfg.factorEjecucion;
  const mesClave = mes || (copia.periodo?.meses || [])[0];
  (copia.comerciales || []).forEach((c) => {
    if (!c.metas || typeof c.metas !== "object") return;
    const bloque = c.metas[mesClave];
    if (!bloque || typeof bloque !== "object") return;
    if (bloque.mision === null || bloque.mision === undefined) return;
    bloque.mision = Number(bloque.mision) * cfg.factorMeta;
  });
  if (cfg.aplicaMetaDirector && copia.director) {
    if (copia.director.porMes?.[mesClave]) {
      const ref = copia.director.porMes[mesClave].metaMisionReferencia;
      if (ref !== null && ref !== undefined) {
        copia.director.porMes[mesClave].metaMisionReferencia = Number(ref) * cfg.factorMeta;
      }
    }
    if (copia.director.metaMisionEquipo !== null && copia.director.metaMisionEquipo !== undefined) {
      copia.director.metaMisionEquipo = Number(copia.director.metaMisionEquipo) * cfg.factorMeta;
    }
  }
  return copia;
}

function cumplimientoDe(meta, venta) {
  const m = Number(meta);
  const v = Number(venta);
  if (!Number.isFinite(m) || m <= 0 || !Number.isFinite(v)) return null;
  return v / m;
}

function fila({ nombre, rol, actual, escenario }) {
  const pagoActual = actual.pagada;
  const pagoEscenario = escenario.pagada;
  return {
    nombre,
    rol,
    misionProducida: actual.misionProducida,
    misionActual: actual.mision,
    misionEscenario: escenario.mision,
    metaMisionActual: actual.metaMision,
    metaMisionEscenario: escenario.metaMision,
    scoreActual: actual.score,
    scoreEscenario: escenario.score,
    factorActual: actual.factor,
    factorEscenario: escenario.factor,
    puntosVentasActual: actual.puntosVentas,
    puntosVentasEscenario: escenario.puntosVentas,
    nuevaActual: actual.nueva,
    nuevaEscenario: escenario.nueva,
    anterior: actual.anterior,
    esquemaActual: actual.esquema,
    esquemaEscenario: escenario.esquema,
    pagoActual,
    pagoEscenario,
    diferencia: pagoActual === null || pagoActual === undefined || pagoEscenario === null || pagoEscenario === undefined ? null : pagoEscenario - pagoActual,
    cumplimientoMisionActual: actual.cumplimientoMision ?? null,
    cumplimientoMisionEscenario: escenario.cumplimientoMision ?? null,
  };
}

function datosComercial(resultado) {
  return {
    score: resultado.score,
    factor: resultado.factor ?? null,
    puntosVentas: resultado.puntos?.ventas ?? null,
    nueva: resultado.pagoNuevo,
    anterior: resultado.pagoAnterior,
    esquema: resultado.transicion?.esquema,
    pagada: resultado.transicion?.pagada ?? null,
    mision: resultado.ventas?.mision ?? null,
    misionProducida: resultado.mision?.valorReal ?? null,
    metaMision: resultado.metas?.mision ?? null,
    cumplimientoMision: cumplimientoDe(resultado.metas?.mision, resultado.ventas?.mision),
  };
}

function datosDirector(director) {
  const meta = director.metasEquipo?.mision ?? null;
  const venta = director.ventasEquipo?.mision ?? null;
  return {
    score: director.elegido?.score ?? null,
    factor: director.elegido?.factor ?? null,
    puntosVentas: director.elegido?.puntos?.ventas ?? null,
    nueva: director.elegido?.pago ?? null,
    anterior: director.pagoAnterior ?? null,
    esquema: director.transicion?.esquema,
    pagada: director.transicion?.pagada ?? null,
    mision: venta,
    misionProducida: null,
    metaMision: meta,
    cumplimientoMision: cumplimientoDe(meta, venta),
  };
}

/**
 * Cadena de pasos Oficial → escenario (solo ejecución) para una persona.
 * No calcula: solo organiza campos ya liquidados.
 */
export function desglosePersonaCompleto(filaCompleta, factores = {}) {
  const fA = factores.factorA;
  return {
    nombre: filaCompleta.nombre,
    rol: filaCompleta.rol,
    pasos: [
      {
        id: "producida",
        etiqueta: "1. Misión producida (BASE del archivo)",
        ayuda: "No cambia: el escenario no toca lo facturado.",
        oficial: filaCompleta.misionProducida,
        a: filaCompleta.misionProducida,
        tipo: "pesos",
      },
      {
        id: "factorEjecucion",
        etiqueta: "2. Factor de ejecución de Misión",
        ayuda: "Oficial = 100 %. El escenario aplica el % solo a la política nueva.",
        oficial: 1,
        a: fA,
        tipo: "factor",
      },
      {
        id: "reconocida",
        etiqueta: "3. Misión reconocida en ventas (nueva)",
        ayuda: "Producida × factor.",
        oficial: filaCompleta.misionOficial,
        a: filaCompleta.misionA,
        tipo: "pesos",
      },
      {
        id: "meta",
        etiqueta: "4. Meta de Misión",
        ayuda: "No cambia en este escenario (solo baja la ejecución).",
        oficial: filaCompleta.metaMisionOficial,
        a: filaCompleta.metaMisionA,
        tipo: "pesos",
      },
      {
        id: "cumplimiento",
        etiqueta: "5. Cumplimiento de Misión (reconocida ÷ meta)",
        ayuda: "Al bajar solo la ejecución, el % suele caer.",
        oficial: filaCompleta.cumplimientoMisionOficial,
        a: filaCompleta.cumplimientoMisionA,
        tipo: "pct",
      },
      {
        id: "puntosVentas",
        etiqueta: "6. Puntos de ventas (indicador)",
        ayuda: "Salen del cumplimiento ponderado de todos los productos, incluido Misión.",
        oficial: filaCompleta.puntosVentasOficial,
        a: filaCompleta.puntosVentasA,
        tipo: "decimal",
      },
      {
        id: "score",
        etiqueta: "7. Score total",
        ayuda: "Suma de indicadores. Si baja de 80, la política nueva puede pagar 0.",
        oficial: filaCompleta.scoreOficial,
        a: filaCompleta.scoreA,
        tipo: "decimal",
      },
      {
        id: "factorPago",
        etiqueta: "8. Factor de pago (curva)",
        ayuda: "Sale del score. 0 si está bajo el mínimo.",
        oficial: filaCompleta.factorOficial,
        a: filaCompleta.factorAPago,
        tipo: "factor",
      },
      {
        id: "nueva",
        etiqueta: "9. Pago política nueva",
        ayuda: "IMR × factor de pago (sin BTL).",
        oficial: filaCompleta.nuevaOficial,
        a: filaCompleta.nuevaA,
        tipo: "pesos",
      },
      {
        id: "anterior",
        etiqueta: "10. Pago esquema anterior",
        ayuda: "No cambia: el escenario solo toca la política nueva.",
        oficial: filaCompleta.anterior,
        a: filaCompleta.anterior,
        tipo: "pesos",
      },
      {
        id: "esquema",
        etiqueta: "11. Esquema que gana (transición)",
        ayuda: "Se paga el mayor entre anterior y nueva.",
        oficial: filaCompleta.esquemaOficial,
        a: filaCompleta.esquemaA,
        tipo: "esquema",
      },
      {
        id: "pagaria",
        etiqueta: "12. Valor a pagar",
        ayuda: "Resultado final de la transición (sin BTL ni ajustes).",
        oficial: filaCompleta.oficial,
        a: filaCompleta.pagoA,
        tipo: "pesos",
      },
    ],
    difA: filaCompleta.difA,
  };
}

/** Une dos liquidaciones del mismo mes (actual y escenario) en filas comparables, con total del equipo. */
export function compararLiquidaciones(actual, escenario) {
  const filas = actual.resultados.map((resultado) => {
    const par = escenario.resultados.find((item) => item.nombre === resultado.nombre);
    return fila({ nombre: resultado.nombre, rol: "comercial", actual: datosComercial(resultado), escenario: datosComercial(par || {}) });
  });
  const director = fila({ nombre: "Director comercial", rol: "director", actual: datosDirector(actual.director || {}), escenario: datosDirector(escenario.director || {}) });
  director.misionProducida = filas.reduce((suma, item) => suma + (Number(item.misionProducida) || 0), 0);
  const todas = [...filas, director];
  const sumar = (clave) => (todas.some((item) => item[clave] === null || item[clave] === undefined) ? null : todas.reduce((suma, item) => suma + item[clave], 0));
  return {
    filas: todas,
    total: { pagoActual: sumar("pagoActual"), pagoEscenario: sumar("pagoEscenario"), diferencia: sumar("diferencia") },
  };
}

/**
 * Liquida el mes dos veces (actual y escenario de Misión A) con los mismos archivos.
 * entradas: { filas, eventos, mes, facturaAEvento, filasProduccionDetalle }.
 */
export function compararEscenarioMision(entradas, parametros, liquidacionActual = null) {
  const { filas, eventos, mes, facturaAEvento, filasProduccionDetalle = [] } = entradas;
  const actual = liquidacionActual || liquidarMes(filas, eventos, parametros, mes, facturaAEvento, filasProduccionDetalle);
  const parametrosB = parametrosEscenarioMision(parametros);
  const escenario = liquidarMes(filas, eventos, parametrosB, mes, facturaAEvento, filasProduccionDetalle);
  return { ...compararLiquidaciones(actual, escenario), factor: parametrosB.mision.factorPoliticaNueva, actual, escenario };
}

/** Escenario B: meta + ejecución. */
export function compararEscenarioMisionMetaYEjecucion(entradas, parametros, liquidacionActual = null) {
  const { filas, eventos, mes, facturaAEvento, filasProduccionDetalle = [] } = entradas;
  const actual = liquidacionActual || liquidarMes(filas, eventos, parametros, mes, facturaAEvento, filasProduccionDetalle);
  const parametrosB = parametrosEscenarioMisionMetaYEjecucion(parametros, mes);
  const escenario = liquidarMes(filas, eventos, parametrosB, mes, facturaAEvento, filasProduccionDetalle);
  const cfg = configMisionMetaYEjecucion(parametros);
  return {
    ...compararLiquidaciones(actual, escenario),
    factorEjecucion: parametrosB.mision.factorPoliticaNueva,
    factorMeta: cfg.factorMeta,
    aplicaMetaDirector: cfg.aplicaMetaDirector,
    actual,
    escenario,
  };
}

/**
 * Comparativo consolidado: oficial + escenario de Misión (solo ejecución).
 * No cambia la liquidación oficial. Usa compararEscenarioMision.
 */
export function compararEscenariosCompleto(entradas, parametros, liquidacionActual = null) {
  const { filas: filasEntrada, eventos, mes, facturaAEvento, filasProduccionDetalle = [] } = entradas;
  const actual = liquidacionActual || liquidarMes(filasEntrada, eventos, parametros, mes, facturaAEvento, filasProduccionDetalle);
  const a = compararEscenarioMision(entradas, parametros, actual);

  const filas = a.filas.map((filaA) => {
    const oficial = filaA.pagoActual;
    const pagoA = filaA.pagoEscenario;
    return {
      nombre: filaA.nombre,
      rol: filaA.rol,
      anterior: filaA.anterior,
      nuevaOficial: filaA.nuevaActual,
      oficial,
      esquemaOficial: filaA.esquemaActual,
      scoreOficial: filaA.scoreActual,
      factorOficial: filaA.factorActual,
      puntosVentasOficial: filaA.puntosVentasActual,
      misionOficial: filaA.misionActual,
      metaMisionOficial: filaA.metaMisionActual,
      scoreA: filaA.scoreEscenario,
      factorAPago: filaA.factorEscenario,
      puntosVentasA: filaA.puntosVentasEscenario,
      nuevaA: filaA.nuevaEscenario,
      esquemaA: filaA.esquemaEscenario,
      pagoA,
      difA: oficial === null || pagoA === null || oficial === undefined || pagoA === undefined ? null : pagoA - oficial,
      misionA: filaA.misionEscenario,
      metaMisionA: filaA.metaMisionEscenario,
      cumplimientoMisionA: filaA.cumplimientoMisionEscenario,
      misionProducida: filaA.misionProducida,
      cumplimientoMisionOficial: filaA.cumplimientoMisionActual,
    };
  });

  const sumar = (clave) => {
    if (filas.some((f) => f[clave] === null || f[clave] === undefined)) return null;
    return filas.reduce((s, f) => s + f[clave], 0);
  };

  return {
    filas,
    total: {
      anterior: sumar("anterior"),
      nuevaOficial: sumar("nuevaOficial"),
      oficial: sumar("oficial"),
      pagoA: sumar("pagoA"),
      difA: sumar("difA"),
    },
    factorA: a.factor,
    actual,
    escenarioA: a.escenario,
    comparacionA: a,
  };
}
