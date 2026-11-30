/**
 * Registro de pendientes y posibles reliquidaciones (Pieza 5).
 * Generado desde liquidación + avisos de carga. No cambia el pago oficial.
 * Simulación. No es un pago oficial.
 */

import { eduSinMargenValidado } from "./criterios.js";
import { faltantes as faltantesBtl } from "./btlArchivos.js";

function pesos(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return null;
  return Math.round(Number(valor));
}

/**
 * @returns {{ casos: Array, sinPendientes: boolean, etiqueta: string }}
 */
export function registrarPendientes(liquidacion, parametros, opciones = {}) {
  const casos = [];
  const mes = opciones.mes || "";
  const avisosCarga = opciones.avisosCarga || { casos: [] };
  const etiqueta = parametros?.textosPolitica?.etiquetaSimulacion || "Simulación. No es un pago oficial.";

  (liquidacion?.resultados || []).forEach((r) => {
    (r.faltantes || []).forEach((f) => {
      casos.push({
        caso: `Dato faltante: ${f}`,
        persona: r.nombre,
        impacto: null,
        impactoTexto: "No estimable",
        quienDecide: "Dirección Comercial",
        estado: "Pendiente",
        accion: "Completar dato en encabezados / Parámetros",
        codigo: "faltante",
      });
    });
    (r.avisos || []).forEach((a) => {
      if (/no tiene fecha/i.test(a) || /sin clasificar/i.test(a) || /comisi/i.test(a)) {
        casos.push({
          caso: a,
          persona: r.nombre,
          impacto: null,
          impactoTexto: "No estimable",
          quienDecide: "Financiera",
          estado: "Pendiente",
          accion: "Revisar aviso de liquidación",
          codigo: "avisoLiquidacion",
        });
      }
    });
  });

  (liquidacion?.director?.avisos || []).forEach((a) => {
    casos.push({
      caso: a,
      persona: parametros?.director?.nombreCorto || "Director",
      impacto: null,
      impactoTexto: "No estimable",
      quienDecide: "Dirección Comercial",
      estado: "Pendiente",
      accion: "Revisar aviso del director",
      codigo: "avisoDirector",
    });
  });

  // Edu/AT sin margen.
  const sinMargen = eduSinMargenValidado(liquidacion);
  sinMargen.porPersona.forEach((p) => {
    casos.push({
      caso: "Ventas Edu/AT sin margen validado (reconocidas al 100 % por defecto)",
      persona: p.nombre,
      impacto: pesos(p.monto),
      impactoTexto: `$ ${pesos(p.monto).toLocaleString("es-CO")} reconocidos sin margen`,
      quienDecide: "Financiera / Comité",
      estado: "Pendiente",
      accion: "Certificar margen o reliquidar",
      codigo: "margenSinValidar",
    });
  });

  // BTL sin utilidad presupuestada.
  (liquidacion?.btl || []).forEach((item) => {
    const ev = item.evento || {};
    const faltaUtil = ev.utilidadPresupuestada === null || ev.utilidadPresupuestada === undefined || ev.utilidadPresupuestada === "";
    const faltan = typeof faltantesBtl === "function" ? faltantesBtl(ev) : [];
    if (faltaUtil || (faltan && faltan.length)) {
      casos.push({
        caso: `BTL sin liquidación completa${faltan?.length ? `: falta ${faltan.join(", ")}` : " (sin utilidad presupuestada)"}`,
        persona: ev.responsable || "BTL",
        impacto: 0,
        impactoTexto: "$ 0 (no causado)",
        quienDecide: "Financiera",
        estado: "Pendiente",
        accion: "Completar cierre / utilidad presupuestada",
        codigo: "btlSinUtilidad",
      });
    }
  });

  // Meta Misión escenario B / regla 100 % / tasa BTL anterior.
  const control = parametros?.control?.supuestosPendientes || {};
  if (control.misionMeta?.activo !== false) {
    casos.push({
      caso: control.misionMeta?.descripcion || "Escenario B de Misión pendiente de decisión",
      persona: "Equipo",
      impacto: null,
      impactoTexto: "No afecta lo no controvertido",
      quienDecide: control.misionMeta?.quienDecide || "Comité / Junta",
      estado: "Sujeto a definición",
      accion: "Decidir adopción del escenario B (no cambia liquidación oficial)",
      codigo: "misionMeta",
    });
  }
  if (control.regla100BaseSocial?.activo !== false && parametros?.director?.regla100BaseSocial) {
    casos.push({
      caso: control.regla100BaseSocial?.descripcion || "Regla del 100 % en base social",
      persona: "Equipo / Director",
      impacto: null,
      impactoTexto: "No reduce lo no controvertido (ya aplica el valor más bajo)",
      quienDecide: control.regla100BaseSocial?.quienDecide || "Comité",
      estado: "Sujeto a definición",
      accion: "Validar numeral de la política",
      codigo: "regla100BaseSocial",
    });
  }
  if (parametros?.anterior?.tasaBtl != null) {
    casos.push({
      caso: `Tasa BTL anterior (${(Number(parametros.anterior.tasaBtl) * 100).toLocaleString("es-CO", { maximumFractionDigits: 2 })} %) — supuesto`,
      persona: "Equipo",
      impacto: null,
      impactoTexto: "Informativo (no entra a transición si btlEntraTransicion es false)",
      quienDecide: "Dirección Comercial / Financiera",
      estado: "Pendiente",
      accion: "Confirmar tasa BTL del esquema anterior",
      codigo: "tasaBtlAnterior",
    });
  }

  // Encabezado incompleto (solo marca, sin mostrar el dato).
  (parametros?.comerciales || []).forEach((c) => {
    const doc = c.documento;
    if (doc === null || doc === undefined || String(doc).trim() === "") {
      casos.push({
        caso: "Encabezado incompleto: falta un dato de identificación",
        persona: c.nombre || "Comercial",
        impacto: null,
        impactoTexto: "No estimable",
        quienDecide: "Gestión Humana",
        estado: "Pendiente",
        accion: "Completar encabezado (dato faltante)",
        codigo: "encabezadoIncompleto",
      });
    }
  });

  // Avisos de carga.
  (avisosCarga.casos || []).forEach((c) => {
    casos.push({
      caso: c.texto,
      persona: "Carga",
      impacto: c.impacto === null || c.impacto === undefined ? null : pesos(c.impacto),
      impactoTexto: c.impacto === null || c.impacto === undefined ? "No estimable" : `$ ${pesos(c.impacto).toLocaleString("es-CO")}`,
      quienDecide: c.quienDecide || "Financiera",
      estado: "Pendiente",
      accion: c.accion || "Revisar aviso de carga",
      codigo: c.codigo || "avisoCarga",
    });
  });

  // Meta director escenario B.
  if (parametros?.escenarios?.misionMetaYEjecucion?.aplicaMetaDirector !== true) {
    casos.push({
      caso: "Meta de Misión del director no se escala en el escenario B (aplicaMetaDirector = false)",
      persona: "Director",
      impacto: null,
      impactoTexto: "Supuesto pendiente de confirmar",
      quienDecide: "Comité",
      estado: "Sujeto a definición",
      accion: "Confirmar si la meta del director se escala en el escenario B",
      codigo: "aplicaMetaDirector",
    });
  }

  return {
    casos,
    sinPendientes: casos.length === 0,
    etiqueta,
    mes,
  };
}
