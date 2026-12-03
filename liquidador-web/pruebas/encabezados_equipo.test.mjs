/**
 * Al cargar encabezados con bloque «equipo», actualiza activoDesde (y campos de liquidación).
 * node --test pruebas/encabezados_equipo.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { aplicarEncabezados } from "../js/encabezados.js";
import { obtenerParametros } from "../js/parametros.js";
import { liquidarMes } from "../js/calculos.js";

globalThis.document = {
  dispatchEvent() {},
};

describe("equipo desde encabezados", () => {
  it("actualiza activoDesde de quien ya estaba y lo incluye en el mes", () => {
    const p = obtenerParametros();
    p.comerciales = [
      {
        nombre: "Comercial Entrante",
        nombreFacturacion: "Comercial Entrante",
        activoDesde: "2026-12",
        basico: 1_000_000,
        oportunidad: 500_000,
        baseSocialInicial: null,
        tieneEsquemaAnterior: false,
        metas: {
          "2026-10": { eduAt: null, mision: null, congreso: null },
          "2026-11": { eduAt: 10_000_000, mision: 0, congreso: null },
          "2026-12": { eduAt: 10_000_000, mision: 0, congreso: null },
        },
      },
      {
        nombre: "Comercial Viejo",
        nombreFacturacion: "Comercial Viejo",
        activoDesde: "2026-10",
        basico: 2_000_000,
        oportunidad: 1_000_000,
        baseSocialInicial: 50,
        tieneEsquemaAnterior: true,
        metas: {
          "2026-10": { eduAt: 1, mision: 0, congreso: 0 },
          "2026-11": { eduAt: 1, mision: 0, congreso: 0 },
          "2026-12": { eduAt: 1, mision: 0, congreso: 0 },
        },
      },
    ];

    aplicarEncabezados({
      comerciales: [
        { nombre: "Comercial Entrante", basico: 1_000_000, oportunidad: 500_000 },
        { nombre: "Comercial Viejo", basico: 2_000_000, oportunidad: 1_000_000 },
      ],
      equipo: {
        comerciales: [
          {
            nombre: "Comercial Entrante",
            nombreFacturacion: "Comercial Entrante",
            activoDesde: "2026-11",
            basico: 1_000_000,
            oportunidad: 500_000,
            tieneEsquemaAnterior: false,
            metas: {
              "2026-11": { eduAt: 10_000_000, mision: 0, congreso: null },
            },
          },
          {
            nombre: "Comercial Viejo",
            nombreFacturacion: "Comercial Viejo",
            activoDesde: "2026-10",
            basico: 2_000_000,
            oportunidad: 1_000_000,
            tieneEsquemaAnterior: true,
          },
        ],
      },
    }, "test");

    const entrante = p.comerciales.find((c) => c.nombre === "Comercial Entrante");
    assert.equal(entrante.activoDesde, "2026-11");

    const liq = liquidarMes([], [], p, "2026-11", new Map(), []);
    const nombres = liq.resultados.map((r) => r.nombre);
    assert.ok(nombres.includes("Comercial Entrante"));
    assert.ok(nombres.includes("Comercial Viejo"));
  });
});
