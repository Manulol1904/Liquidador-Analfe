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

function fila({ nombre, rol, actual, escenario }) {
  const pagoActual = actual.pagada;
  const pagoEscenario = escenario.pagada;
  return {
    nombre,
    rol,
    misionProducida: actual.misionProducida,
    misionActual: actual.mision,
    misionEscenario: escenario.mision,
    scoreActual: actual.score,
    scoreEscenario: escenario.score,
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
    nueva: resultado.pagoNuevo,
    anterior: resultado.pagoAnterior,
    esquema: resultado.transicion?.esquema,
    pagada: resultado.transicion?.pagada ?? null,
    mision: resultado.ventas?.mision ?? null,
    misionProducida: resultado.mision?.valorReal ?? null,
    metaMision: resultado.metas?.mision ?? null,
    cumplimientoMision: (() => {
      const meta = Number(resultado.metas?.mision);
      const venta = Number(resultado.ventas?.mision);
      if (!Number.isFinite(meta) || meta <= 0 || !Number.isFinite(venta)) return null;
      return venta / meta;
    })(),
  };
}

function datosDirector(director) {
  return {
    score: director.elegido?.score ?? null,
    nueva: director.elegido?.pago ?? null,
    anterior: director.pagoAnterior ?? null,
    esquema: director.transicion?.esquema,
    pagada: director.transicion?.pagada ?? null,
    mision: director.ventasEquipo?.mision ?? null,
    misionProducida: null,
    metaMision: director.metasEquipo?.mision ?? null,
    cumplimientoMision: null,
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
 * Comparativo consolidado: oficial + escenarios A y B.
 * No cambia la liquidación oficial. A se calcula igual que compararEscenarioMision.
 */
export function compararEscenariosCompleto(entradas, parametros, liquidacionActual = null) {
  const { filas: filasEntrada, eventos, mes, facturaAEvento, filasProduccionDetalle = [] } = entradas;
  const actual = liquidacionActual || liquidarMes(filasEntrada, eventos, parametros, mes, facturaAEvento, filasProduccionDetalle);
  const a = compararEscenarioMision(entradas, parametros, actual);
  const b = compararEscenarioMisionMetaYEjecucion(entradas, parametros, actual);

  const porNombre = (comparacion, nombre) => comparacion.filas.find((f) => f.nombre === nombre) || {};

  const filas = a.filas.map((filaA) => {
    const filaB = porNombre(b, filaA.nombre);
    const oficial = filaA.pagoActual;
    const pagoA = filaA.pagoEscenario;
    const pagoB = filaB.pagoEscenario;
    return {
      nombre: filaA.nombre,
      rol: filaA.rol,
      anterior: filaA.anterior,
      nuevaOficial: filaA.nuevaActual,
      oficial,
      esquemaOficial: filaA.esquemaActual,
      // A
      scoreA: filaA.scoreEscenario,
      nuevaA: filaA.nuevaEscenario,
      esquemaA: filaA.esquemaEscenario,
      pagoA,
      difA: oficial === null || pagoA === null || oficial === undefined || pagoA === undefined ? null : pagoA - oficial,
      // B
      scoreB: filaB.scoreEscenario,
      nuevaB: filaB.nuevaEscenario,
      esquemaB: filaB.esquemaEscenario,
      pagoB,
      difB: oficial === null || pagoB === null || oficial === undefined || pagoB === undefined ? null : pagoB - oficial,
      misionProducida: filaA.misionProducida,
      cumplimientoMisionOficial: filaA.cumplimientoMisionActual,
      cumplimientoMisionB: filaB.cumplimientoMisionEscenario,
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
      pagoB: sumar("pagoB"),
      difA: sumar("difA"),
      difB: sumar("difB"),
    },
    factorA: a.factor,
    factorEjecucionB: b.factorEjecucion,
    factorMetaB: b.factorMeta,
    aplicaMetaDirector: b.aplicaMetaDirector,
    actual,
    escenarioA: a.escenario,
    escenarioB: b.escenario,
    comparacionA: a,
    comparacionB: b,
  };
}
