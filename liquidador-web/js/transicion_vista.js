/**
 * Pieza 2 — Transición visible.
 * Solo presentación: lee liquidación + parámetros. No cambia el pago.
 * Simulación. No es un pago oficial.
 */

import { inicioTransicion, finTransicion } from "./calculos.js";
import { nombreEsquema } from "./utilidades.js";

function pesosTexto(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "Pendiente";
  return `$ ${Math.round(Number(valor)).toLocaleString("es-CO")}`;
}

function mesEnPeriodo(mes, parametros) {
  const desde = inicioTransicion(parametros);
  const hasta = finTransicion(parametros);
  if (!mes || !desde || !hasta) return false;
  return mes >= desde && mes <= hasta;
}

/** Texto «Por qué» generado a partir de los dos pagos y el esquema elegido. */
export function textoPorQueTransicion({ pagoAnterior, pagoNuevo, esquema, enPeriodo, tieneAnterior }) {
  if (tieneAnterior === false) {
    return "Sin esquema anterior: no hay comparación; se aplica la política nueva.";
  }
  if (!enPeriodo) {
    return `Fuera del periodo de transición: se aplica la política nueva (${pesosTexto(pagoNuevo)}).`;
  }
  if (esquema === "pendiente" || pagoNuevo === null || pagoNuevo === undefined) {
    return "Falta un dato para liquidar la política nueva; el pago queda pendiente.";
  }
  if (pagoAnterior === null || pagoAnterior === undefined) {
    return "Sin cálculo del esquema anterior; se aplica la política nueva.";
  }
  if (esquema === "anterior") {
    return `En transición se paga el mayor: anterior ${pesosTexto(pagoAnterior)} ≥ nueva ${pesosTexto(pagoNuevo)}.`;
  }
  return `En transición se paga el mayor: nueva ${pesosTexto(pagoNuevo)} > anterior ${pesosTexto(pagoAnterior)}.`;
}

function metaRegla(parametros) {
  const t = parametros?.textosPolitica?.transicion || {};
  const numeral = String(t.numeral || "").trim();
  return {
    numeral: numeral || "Numeral por confirmar",
    numeralVacio: !numeral,
    texto: t.texto || "Se reconoce el resultado más favorable entre el esquema anterior y el nuevo modelo.",
  };
}

/**
 * Una fila de la tabla de transición (comercial o director).
 * resultado: salida de liquidarComercial o bloque director de liquidarMes.
 */
export function filaTransicion({ nombre, resultado, parametros, mes, rol = "comercial" }) {
  const enPeriodo = mesEnPeriodo(mes, parametros);
  const tieneAnterior = rol === "director"
    ? resultado?.pagoAnterior !== null && resultado?.pagoAnterior !== undefined
    : resultado?.comercial?.tieneEsquemaAnterior !== false;
  const pagoAnterior = resultado?.pagoAnterior ?? null;
  const pagoNuevo = rol === "director"
    ? (resultado?.elegido?.pago ?? resultado?.pagoNuevo ?? null)
    : (resultado?.pagoNuevo ?? null);
  const esquema = resultado?.transicion?.esquema || "pendiente";
  const pagada = resultado?.transicion?.pagada ?? null;
  const regla = metaRegla(parametros);
  return {
    nombre,
    rol,
    pagoAnterior,
    pagoNuevo,
    esquema,
    esquemaTexto: nombreEsquema(esquema),
    pagada,
    porQue: textoPorQueTransicion({ pagoAnterior, pagoNuevo, esquema, enPeriodo, tieneAnterior }),
    reglaNumeral: regla.numeral,
    numeralVacio: regla.numeralVacio,
    reglaTexto: regla.texto,
    enPeriodo,
    tieneAnterior,
  };
}

/** Filas del equipo + director + metadatos del periodo. */
export function tablaTransicion(liquidacion, parametros, mes) {
  const filas = (liquidacion?.resultados || []).map((resultado) =>
    filaTransicion({ nombre: resultado.nombre, resultado, parametros, mes, rol: "comercial" })
  );
  if (liquidacion?.director) {
    filas.push(filaTransicion({
      nombre: parametros?.director?.nombreCorto || parametros?.director?.nombre || "Director comercial",
      resultado: liquidacion.director,
      parametros,
      mes,
      rol: "director",
    }));
  }
  const regla = metaRegla(parametros);
  return {
    filas,
    enPeriodo: mesEnPeriodo(mes, parametros),
    desde: inicioTransicion(parametros),
    hasta: finTransicion(parametros),
    btlEntraTransicion: parametros?.anterior?.btlEntraTransicion === true,
    etiqueta: parametros?.textosPolitica?.etiquetaSimulacion || "Simulación. No es un pago oficial.",
    regla,
  };
}
