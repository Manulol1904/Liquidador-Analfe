/**
 * Pieza 6: estado de revisión de la liquidación del mes.
 * No es una firma digital: solo deja constancia en este navegador.
 * Simulación. No es un pago oficial.
 */

import { obtenerParametros } from "./parametros.js";

export const ESTADOS_REVISION = ["borrador", "revisado", "aprobado"];

const ETIQUETAS_DEFAULT = {
  borrador: "Borrador",
  revisado: "Revisado",
  aprobado: "Aprobado para pago",
};

/** Resumen estable de los archivos cargados (para la huella). */
export function resumenDatosParaHuella(entradas) {
  if (!entradas || typeof entradas !== "object") return null;
  const filas = Array.isArray(entradas.filas) ? entradas.filas : [];
  let sumaBase = 0;
  for (const fila of filas) {
    const n = Number(fila?.base);
    if (Number.isFinite(n)) sumaBase += n;
  }
  return {
    mes: entradas.mes || null,
    nFilas: filas.length,
    nEventos: Array.isArray(entradas.eventos) ? entradas.eventos.length : 0,
    nDetalle: Array.isArray(entradas.filasProduccionDetalle) ? entradas.filasProduccionDetalle.length : 0,
    sumaBase: Math.round(sumaBase * 100) / 100,
  };
}

/** FNV-1a 32-bit → hex. Suficiente para detectar cambios; no es firma criptográfica. */
export function huellaTexto(texto) {
  let h = 0x811c9dc5;
  const s = String(texto ?? "");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (`00000000${(h >>> 0).toString(16)}`).slice(-8);
}

function clonarSinRevision(parametros) {
  const copia = JSON.parse(JSON.stringify(parametros || {}));
  delete copia.revision;
  return copia;
}

/** Cadena canónica que alimenta la huella (parámetros sin bloque revision + resumen de datos). */
export function payloadHuella(parametros, mes, resumenDatos = null) {
  return JSON.stringify({
    mes: mes || null,
    parametros: clonarSinRevision(parametros),
    datos: resumenDatos || null,
  });
}

export function calcularHuella(parametros, mes, resumenDatos = null) {
  return huellaTexto(payloadHuella(parametros, mes, resumenDatos));
}

export function revisionDelMes(parametros, mes) {
  const base = parametros?.revision?.porMes?.[mes] || {};
  const estado = ESTADOS_REVISION.includes(base.estado) ? base.estado : "borrador";
  return {
    estado,
    revisor: base.revisor ?? "",
    fecha: base.fecha ?? null,
    observacion: base.observacion ?? "",
    huella: base.huella ?? null,
    ajustePendiente: base.ajustePendiente === true,
  };
}

export function etiquetaEstado(estado, parametros = null) {
  const etiquetas = parametros?.textosPolitica?.revision?.etiquetas || ETIQUETAS_DEFAULT;
  return etiquetas[estado] || ETIQUETAS_DEFAULT[estado] || String(estado || "Borrador");
}

export function claseBadgeEstado(estado) {
  if (estado === "aprobado") return "badge--exito";
  if (estado === "revisado") return "badge--neutro";
  return "badge--aviso";
}

export function marcaBorrador(parametros = null) {
  return parametros?.textosPolitica?.revision?.marcaBorrador
    || "BORRADOR – no usar para pago";
}

export function avisoNoEsFirma(parametros = null) {
  return parametros?.textosPolitica?.revision?.noEsFirma
    || "No es una firma digital: deja constancia de quién revisó en este navegador.";
}

export function etiquetaSimulacion(parametros = null) {
  return parametros?.textosPolitica?.etiquetaSimulacion || "Simulación. No es un pago oficial.";
}

/**
 * Líneas de encabezado para Excel.
 * individual: true → solo estado y fecha (sin revisor ni nombres de otros).
 */
export function lineasEncabezadoExport(parametros, mes, { individual = false } = {}) {
  const rev = revisionDelMes(parametros, mes);
  const sim = etiquetaSimulacion(parametros);
  const estadoTxt = etiquetaEstado(rev.estado, parametros);
  const fechaTxt = rev.fecha ? String(rev.fecha) : "sin fecha";
  const lineas = [sim];
  if (individual) {
    lineas.push(`Estado de revisión: ${estadoTxt} · Fecha: ${fechaTxt}`);
  } else {
    const revisorTxt = rev.revisor ? String(rev.revisor) : "sin revisor";
    lineas.push(`Estado de revisión: ${estadoTxt} · Revisor: ${revisorTxt} · Fecha: ${fechaTxt}`);
  }
  if (rev.estado === "borrador") lineas.push(marcaBorrador(parametros));
  return lineas;
}

/** Texto corto para plantillas (una sola celda). */
export function textoEncabezadoRevision(parametros, mes, opciones = {}) {
  return lineasEncabezadoExport(parametros, mes, opciones).join(" · ");
}

/**
 * Actualiza el estado del mes. Si pasa a revisado/aprobado, fija fecha ISO y huella.
 * Mutates parametros.revision.porMes[mes].
 */
export function establecerEstado(parametros, mes, { estado, revisor, observacion, resumenDatos = null } = {}) {
  if (!parametros.revision) parametros.revision = { porMes: {} };
  if (!parametros.revision.porMes) parametros.revision.porMes = {};
  const actual = revisionDelMes(parametros, mes);
  const nuevoEstado = ESTADOS_REVISION.includes(estado) ? estado : "borrador";
  const revisorFinal = revisor !== undefined ? String(revisor ?? "") : actual.revisor;
  const obsFinal = observacion !== undefined ? String(observacion ?? "") : actual.observacion;
  const cambioEstado = nuevoEstado !== actual.estado;
  const fecha = cambioEstado || !actual.fecha ? new Date().toISOString() : actual.fecha;
  let huella = null;
  if (nuevoEstado === "aprobado") {
    huella = calcularHuella(parametros, mes, resumenDatos);
  }
  parametros.revision.porMes[mes] = {
    ...actual,
    estado: nuevoEstado,
    revisor: revisorFinal,
    observacion: obsFinal,
    fecha,
    huella,
  };
  return parametros.revision.porMes[mes];
}

/**
 * Si estaba Aprobado y la huella ya no coincide (parámetros o archivos), vuelve a Borrador.
 * @returns {{ degradado: boolean, motivo: string|null, revision: object }}
 */
export function verificarYDegradarSiCambio(parametros, mes, resumenDatos = null) {
  const rev = revisionDelMes(parametros, mes);
  if (rev.estado !== "aprobado" || !rev.huella) {
    return { degradado: false, motivo: null, revision: rev };
  }
  const actual = calcularHuella(parametros, mes, resumenDatos);
  if (actual === rev.huella) {
    return { degradado: false, motivo: null, revision: rev };
  }
  parametros.revision.porMes[mes] = {
    ...rev,
    estado: "borrador",
    fecha: new Date().toISOString(),
    huella: null,
    observacion: rev.observacion
      ? `${rev.observacion} · Volvió a borrador: cambió un parámetro o se recargaron archivos.`
      : "Volvió a borrador: cambió un parámetro o se recargaron archivos.",
  };
  return {
    degradado: true,
    motivo: "La liquidación aprobada cambió (parámetros o archivos). Volvió a Borrador.",
    revision: parametros.revision.porMes[mes],
  };
}

/** Asegura el registro del mes visible y aplica degradación si corresponde. */
export function sincronizarRevisionMes(mes, resumenDatos = null) {
  const parametros = obtenerParametros();
  if (!mes) return { degradado: false, motivo: null, revision: revisionDelMes(parametros, "") };
  if (!parametros.revision) parametros.revision = { porMes: {} };
  if (!parametros.revision.porMes[mes]) {
    parametros.revision.porMes[mes] = {
      estado: "borrador",
      revisor: "",
      fecha: null,
      observacion: "",
      huella: null,
      ajustePendiente: false,
    };
  }
  return verificarYDegradarSiCambio(parametros, mes, resumenDatos);
}
