/**
 * Meta de base social: fórmula por defecto; override mes a mes desde Parámetros.
 * node --test pruebas/base_social_meta_mes.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  metaBaseSocialCalculada,
  metaBaseSocialDelMes,
  liquidarComercial,
  baseSocialInicioDelMes,
  etiquetaBaseSocialCorte,
} from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { comercialSintetico } from "./fixtures/equipo_sintetico.mjs";

const p = structuredClone(PARAMETROS_INICIALES);

describe("meta base social por mes", () => {
  it("fórmula: Base 30 sep + pasos × incremento", () => {
    const comercial = { baseSocialInicial: 100, baseSocialMes: {} };
    assert.equal(metaBaseSocialCalculada(comercial, "2026-10", p), 101); // paso 1
    assert.equal(metaBaseSocialCalculada(comercial, "2026-11", p), 102); // paso 2
    assert.equal(metaBaseSocialCalculada(comercial, "2026-12", p), 103); // paso 3
  });

  it("si hay meta manual en el mes, reemplaza la fórmula", () => {
    const comercial = {
      baseSocialInicial: 100,
      baseSocialMes: { "2026-11": { meta: 150 } },
    };
    assert.deepEqual(metaBaseSocialDelMes(comercial, "2026-10", p), { meta: 101, origen: "formula" });
    assert.deepEqual(metaBaseSocialDelMes(comercial, "2026-11", p), { meta: 150, origen: "manual" });
  });

  it("liquidarComercial usa la meta manual del mes", () => {
    const comercial = {
      ...comercialSintetico(),
      baseSocialInicial: 87,
      ingresos: 0,
      retiros: 0,
      baseSocialMes: {
        "2026-10": { meta: 200 },
        "2026-11": { meta: null },
        "2026-12": { meta: null },
      },
      satisfaccion: 80,
      serfiscal: 100,
      ofertasAprobadas: 0,
      primerasVentas: 0,
    };
    const r = liquidarComercial(comercial, [], "2026-10", p, new Map(), new Map(), []);
    assert.equal(r.baseSocial.meta, 200);
    assert.equal(r.baseSocial.metaOrigen, "manual");
    assert.equal(r.baseSocial.metaCalculada, 88);
  });

  it("noviembre abre con el cierre a 30 de octubre", () => {
    assert.equal(etiquetaBaseSocialCorte("2026-10"), "Base social a 30 de octubre");
    const comercial = {
      ...comercialSintetico(),
      baseSocialInicial: 87,
      ingresos: 5,
      retiros: 2,
      baseSocialMes: {
        "2026-10": { meta: null },
        "2026-11": { meta: null, ingresos: 1, retiros: 0 },
        "2026-12": { meta: null },
      },
      satisfaccion: 80,
      serfiscal: 100,
      ofertasAprobadas: 0,
      primerasVentas: 0,
    };
    assert.equal(baseSocialInicioDelMes(comercial, "2026-10", p), 87);
    assert.equal(baseSocialInicioDelMes(comercial, "2026-11", p), 90); // 87+5-2
    const oct = liquidarComercial(comercial, [], "2026-10", p, new Map(), new Map(), []);
    assert.equal(oct.baseSocial.baseInicio, 87);
    assert.equal(oct.baseSocial.cierre, 90);
    assert.equal(oct.baseSocial.etiquetaBase, "Base social a 30 de septiembre");
    const nov = liquidarComercial(comercial, [], "2026-11", p, new Map(), new Map(), []);
    assert.equal(nov.baseSocial.baseInicio, 90);
    assert.equal(nov.baseSocial.cierre, 91); // 90+1-0
    assert.equal(nov.baseSocial.etiquetaBase, "Base social a 30 de octubre");
  });

  it("sin regla del 100 %: bajo meta aún suma puntos proporcionales", () => {
    const comercial = {
      ...comercialSintetico(),
      baseSocialInicial: 87,
      ingresos: 0,
      retiros: 0,
      baseSocialMes: { "2026-10": { meta: 200 } },
      satisfaccion: 80,
      serfiscal: 100,
      ofertasAprobadas: 0,
      primerasVentas: 0,
    };
    const bajo = liquidarComercial(comercial, [], "2026-10", p, new Map(), new Map(), []);
    assert.ok(bajo.baseSocial.cumplimiento < 1);
    // 87/200 × peso 20 = 8.7 (no se corta a 0)
    assert.equal(bajo.puntos.baseSocial, 8.7);

    const cumple = liquidarComercial({
      ...comercial,
      ingresos: 113,
      baseSocialMes: { "2026-10": { meta: 100 } },
    }, [], "2026-10", p, new Map(), new Map(), []);
    assert.ok(cumple.baseSocial.cumplimiento >= 1);
    assert.ok(cumple.puntos.baseSocial > 0);
  });
});
