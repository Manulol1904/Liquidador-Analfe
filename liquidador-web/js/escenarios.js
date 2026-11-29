/**
 * Escenarios de comparación. No tienen fórmulas propias: corren el mismo motor (liquidarMes)
 * con una copia de los parámetros modificada. La liquidación oficial no se toca.
 */
import { liquidarMes } from "./calculos.js";

export const ESCENARIO_MISION = "misionInternacional";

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
 * Liquida el mes dos veces (actual y escenario de Misión) con los mismos archivos.
 * entradas: { filas, eventos, mes, facturaAEvento, filasProduccionDetalle }.
 */
export function compararEscenarioMision(entradas, parametros, liquidacionActual = null) {
  const { filas, eventos, mes, facturaAEvento, filasProduccionDetalle = [] } = entradas;
  const actual = liquidacionActual || liquidarMes(filas, eventos, parametros, mes, facturaAEvento, filasProduccionDetalle);
  const parametrosB = parametrosEscenarioMision(parametros);
  const escenario = liquidarMes(filas, eventos, parametrosB, mes, facturaAEvento, filasProduccionDetalle);
  return { ...compararLiquidaciones(actual, escenario), factor: parametrosB.mision.factorPoliticaNueva, actual, escenario };
}
