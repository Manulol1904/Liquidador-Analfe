/**
 * Al cargar encabezados con bloque «equipo», actualiza activoDesde (y campos de liquidación).
 * node --test pruebas/encabezados_equipo.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { aplicarEncabezados, mesDesdeAplicaDesde } from "../js/encabezados.js";
import { obtenerParametros } from "../js/parametros.js";
import { liquidarMes } from "../js/calculos.js";

globalThis.document = {
  dispatchEvent() {},
};

describe("equipo desde encabezados", () => {
  it("lee aplicaDesde y crea comerciales que faltan (sin bloque equipo)", () => {
    assert.equal(mesDesdeAplicaDesde("2026-12-01"), "2026-12");
    const p = obtenerParametros();
    p.comerciales = [];

    aplicarEncabezados({
      comerciales: [
        {
          nombre: "Persona Nueva Completa",
          nombreOficial: "Persona Nueva Completa",
          basico: 3_500_000,
          oportunidad: 2_000_000,
          aplicaDesde: "2026-12-01",
          comparaEsquemaAnterior: false,
          referenciaMercado: { tipo: "Q2", nombre: "Mediana", valor: 1 },
          documento: "1",
          cargo: "Ejecutivo",
        },
      ],
    }, "test");

    const persona = p.comerciales.find((c) => c.nombre === "Persona Nueva Completa");
    assert.ok(persona);
    assert.equal(persona.activoDesde, "2026-12");
    assert.equal(persona.tieneEsquemaAnterior, false);
  });

  it("si el Excel del mes trae al asesor, liquida aunque aplicaDesde sea posterior", () => {
    const p = obtenerParametros();
    p.comerciales = [
      {
        nombre: "Persona Nueva Completa",
        nombreFacturacion: "Persona Nueva Completa",
        activoDesde: "2026-12",
        basico: 3_500_000,
        oportunidad: 2_000_000,
        tieneEsquemaAnterior: false,
        metas: { "2026-11": { eduAt: 1, mision: 0, congreso: 0 } },
      },
    ];
    const filas = [{
      elegida: true,
      hoja: "Facturacion Nov.",
      asesor: "Persona Nueva",
      grupo: "Educación",
      cuenta: "41601103",
      base: 1_000_000,
      fecha: new Date(Date.UTC(2026, 10, 10, 5, 0, 0)),
      estado: p.estados.cuentan[0],
      factura: "F1",
    }];
    const liq = liquidarMes(filas, [], p, "2026-11", new Map(), []);
    assert.ok(liq.resultados.some((r) => r.nombre === "Persona Nueva Completa"));
  });
});
