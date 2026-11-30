/**
 * Selectores de Parámetros: facturasEstado / misionEstado (solo política anterior).
 * node --test pruebas/anterior_estados.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  produccionAnterior,
  misionEsquemaAnterior,
  cuentaEstadoFacturaAnterior,
  estadoPermiteMisionAnterior,
  esRecaudo,
} from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";

const fecha = new Date(Date.UTC(2026, 9, 15, 5, 0, 0));
const comercial = { nombre: "Prueba", nombreFacturacion: "Prueba" };

function params(extraAnterior = {}) {
  const p = structuredClone(PARAMETROS_INICIALES);
  p.anterior = { ...p.anterior, ...extraAnterior };
  return p;
}

describe("estados en política anterior (selectores)", () => {
  it("por defecto solo CANCELADA en facturas y misión", () => {
    const p = params();
    assert.equal(p.anterior.facturasEstado, "cancelada");
    assert.equal(p.anterior.misionEstado, "cancelada");
    assert.equal(cuentaEstadoFacturaAnterior({ estado: "CANCELADA" }, p), true);
    assert.equal(cuentaEstadoFacturaAnterior({ estado: "NO CANCELADA" }, p), false);
    assert.equal(estadoPermiteMisionAnterior({ estado: "NO CANCELADA" }, p), false);
  });

  it("facturasEstado=todas incluye NO CANCELADA en producción (no en política nueva)", () => {
    const p = params({ facturasEstado: "todas" });
    assert.equal(cuentaEstadoFacturaAnterior({ estado: "NO CANCELADA" }, p), true);
    assert.equal(cuentaEstadoFacturaAnterior({ estado: "ANULADA" }, p), false);
    // Política nueva sigue exigiendo CANCELADA vía esRecaudo → esCancelada
    assert.equal(esRecaudo({ estado: "NO CANCELADA", fecha }, "2026-10", p), false);
    assert.equal(esRecaudo({ estado: "CANCELADA", fecha }, "2026-10", p), true);

    const filas = [
      { elegida: true, hoja: "Facturacion ", asesor: "Prueba", grupo: "Educación", cuenta: "41601103", base: 2_000_000, fecha, factura: "E1", estado: "CANCELADA" },
      { elegida: true, hoja: "Facturacion ", asesor: "Prueba", grupo: "Educación", cuenta: "41601103", base: 900_000, fecha, factura: "E2", estado: "NO CANCELADA" },
    ];
    const ant = produccionAnterior(filas, comercial, "2026-10", p);
    assert.equal(ant.produccionBase, 2_900_000);
  });

  it("misionEstado=todas incluye NO CANCELADA en misión", () => {
    const p = params({ misionEstado: "todas" });
    const filas = [
      { elegida: false, hoja: "Misión Int. ", asesor: "Prueba", grupo: "Misión Internacional ", cuenta: "41703001", cantidad: 1, base: 15_500_000, fecha, factura: "M1", estado: "CANCELADA" },
      { elegida: false, hoja: "Misión Int. ", asesor: "Prueba", grupo: "Misión Internacional ", cuenta: "41703001", cantidad: 2, base: 42_384_081, fecha, factura: "M2", estado: "NO CANCELADA" },
    ];
    const m = misionEsquemaAnterior(filas, comercial, "2026-10", p);
    assert.equal(m.unidades, 3);
    assert.equal(m.valor, 3_000_000);
  });
});
