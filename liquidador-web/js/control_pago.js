/**
 * Pieza 1 — Pagable ya vs pendiente (propuesta de presentación).
 * noControvertido = menor entre oficial y variantes conservadoras.
 * No cambia la liquidación oficial. Simulación. No es un pago oficial.
 */

import { liquidarMes } from "./calculos.js";

function oficialDe(resultado, rol) {
  if (!resultado) return null;
  if (resultado.pagoAjustado !== null && resultado.pagoAjustado !== undefined) return resultado.pagoAjustado;
  return resultado.transicion?.pagada ?? null;
}

function motivo(codigo, descripcion, quienDecide) {
  return { codigo, descripcion, quienDecide };
}

/**
 * Aplica una variante conservadora sobre copia de parámetros/entradas y reliquida.
 */
function reliquidarVariante(entradas, parametros, aplicar) {
  const copiaParam = structuredClone(parametros);
  const copiaEntradas = {
    filas: entradas.filas,
    eventos: entradas.eventos,
    mes: entradas.mes,
    facturaAEvento: entradas.facturaAEvento,
    filasProduccionDetalle: entradas.filasProduccionDetalle || [],
  };
  aplicar(copiaParam, copiaEntradas);
  return liquidarMes(
    copiaEntradas.filas,
    copiaEntradas.eventos,
    copiaParam,
    copiaEntradas.mes,
    copiaEntradas.facturaAEvento,
    copiaEntradas.filasProduccionDetalle
  );
}

function pagoPersona(liquidacion, nombre, rol) {
  if (rol === "director") return oficialDe(liquidacion.director, "director");
  const r = (liquidacion.resultados || []).find((item) => item.nombre === nombre);
  return oficialDe(r, "comercial");
}

/**
 * Clasifica el pago de una persona / del equipo.
 * entradas: { filas, eventos, mes, facturaAEvento, filasProduccionDetalle }
 * liquidacion: resultado oficial de liquidarMes
 */
export function clasificarPago(liquidacion, parametros, entradas) {
  const supuestos = parametros?.control?.supuestosPendientes || {};
  const personas = [];

  const agregar = (nombre, rol, resultado) => {
    const oficial = oficialDe(resultado, rol);
    const motivos = [];
    const candidatos = [];

    if (oficial === null || oficial === undefined) {
      motivos.push(motivo("pendiente", "Pago oficial pendiente por faltantes", "Dirección Comercial"));
      personas.push({
        nombre,
        rol,
        oficial: null,
        noControvertido: 0,
        sujetoADefinicion: null,
        motivos,
      });
      return;
    }

    candidatos.push(oficial);

    // Margen sin validar → factorPorDefecto = 0
    if (supuestos.margenSinValidar?.activo !== false) {
      const tieneSinMargen = (resultado.detalleFacturas || []).some(
        (f) => f.productoClave === "eduAt" && f.elegible && f.margenEvento === null
      );
      if (rol === "director" || tieneSinMargen) {
        const liq = reliquidarVariante(entradas, parametros, (p) => {
          if (!p.margen) p.margen = {};
          p.margen.factorPorDefecto = 0;
        });
        const alt = pagoPersona(liq, nombre, rol);
        if (alt !== null && alt !== undefined) {
          candidatos.push(alt);
          if (alt < oficial) {
            motivos.push(motivo(
              "margenSinValidar",
              supuestos.margenSinValidar?.descripcion || "Margen Edu/AT sin validar (variante factor 0)",
              supuestos.margenSinValidar?.quienDecide || "Financiera"
            ));
          }
        }
      }
    }

    // anterior «todas» → variante solo cuentan
    const todas = parametros?.estados?.anteriorTodas;
    const facturasTodas = String(parametros?.anterior?.facturasEstado || "") === String(todas || "");
    const misionTodas = String(parametros?.anterior?.misionEstado || "") === String(todas || "");
    if (supuestos.anteriorTodas?.activo !== false && (facturasTodas || misionTodas)) {
      const liq = reliquidarVariante(entradas, parametros, (p) => {
        if (!p.anterior) p.anterior = {};
        // Cualquier valor distinto de estados.anteriorTodas = modo restringido (solo cuentan).
        p.anterior.facturasEstado = "solo";
        p.anterior.misionEstado = "solo";
      });
      const alt = pagoPersona(liq, nombre, rol);
      if (alt !== null && alt !== undefined) {
        candidatos.push(alt);
        if (alt < oficial) {
          motivos.push(motivo(
            "anteriorTodas",
            supuestos.anteriorTodas?.descripcion || "Selector «todas» → variante solo cancelada",
            supuestos.anteriorTodas?.quienDecide || "Dirección Comercial"
          ));
        }
      }
    }

    // Ajuste manual pendiente: restar ajusteValor positivo del oficial
    const revMes = parametros?.revision?.porMes?.[entradas.mes];
    const ajustePendiente = revMes?.ajustePendiente === true
      || (rol === "comercial" && resultado?.ajuste?.pendiente === true)
      || (rol === "director" && resultado?.ajuste?.pendiente === true);
    const ajusteValor = Number(resultado?.ajuste?.valor);
    if (supuestos.ajusteManual?.activo !== false && ajustePendiente && Number.isFinite(ajusteValor) && ajusteValor > 0) {
      const sinAjuste = oficial - ajusteValor;
      candidatos.push(sinAjuste);
      motivos.push(motivo(
        "ajusteManual",
        supuestos.ajusteManual?.descripcion || "Ajuste manual marcado como pendiente",
        supuestos.ajusteManual?.quienDecide || "Comité"
      ));
    }

    // misionMeta y regla100BaseSocial: sujetos a definición pero NO reducen noControvertido
    if (supuestos.misionMeta?.activo !== false) {
      motivos.push(motivo(
        "misionMeta",
        supuestos.misionMeta?.descripcion || "Escenario B Misión pendiente",
        supuestos.misionMeta?.quienDecide || "Comité"
      ));
    }
    if (supuestos.regla100BaseSocial?.activo !== false && parametros?.director?.regla100BaseSocial) {
      motivos.push(motivo(
        "regla100BaseSocial",
        supuestos.regla100BaseSocial?.descripcion || "Regla del 100 % base social",
        supuestos.regla100BaseSocial?.quienDecide || "Comité"
      ));
    }

    // BTL sin utilidad: no suma al ordinario (pago BTL ya 0); solo motivo informativo
    if (supuestos.btlSinUtilidad?.activo !== false && rol === "comercial") {
      const btlPend = (resultado.btlMes || []).some((item) => {
        const u = item.evento?.utilidadPresupuestada;
        return u === null || u === undefined || u === "";
      });
      if (btlPend) {
        motivos.push(motivo(
          "btlSinUtilidad",
          supuestos.btlSinUtilidad?.descripcion || "BTL sin utilidad presupuestada",
          supuestos.btlSinUtilidad?.quienDecide || "Financiera"
        ));
      }
    }

    const noControvertido = Math.min(...candidatos.filter((v) => v !== null && v !== undefined && !Number.isNaN(v)));
    const sujetoADefinicion = oficial - noControvertido;
    personas.push({
      nombre,
      rol,
      oficial,
      noControvertido,
      sujetoADefinicion,
      motivos: motivos.filter((m) => m),
    });
  };

  (liquidacion?.resultados || []).forEach((r) => agregar(r.nombre, "comercial", r));
  if (liquidacion?.director) {
    agregar(
      parametros?.director?.nombreCorto || parametros?.director?.nombre || "Director comercial",
      "director",
      liquidacion.director
    );
  }

  const sumar = (clave) => {
    if (personas.some((p) => p[clave] === null || p[clave] === undefined)) return null;
    return personas.reduce((s, p) => s + (Number(p[clave]) || 0), 0);
  };

  return {
    personas,
    total: {
      oficial: sumar("oficial"),
      noControvertido: sumar("noControvertido"),
      sujetoADefinicion: sumar("sujetoADefinicion"),
    },
    etiqueta: "Propuesta de presentación para que gerencia decida qué pagar. No es un pago oficial.",
  };
}
