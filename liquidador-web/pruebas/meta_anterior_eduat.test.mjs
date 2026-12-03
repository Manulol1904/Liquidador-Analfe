/**
 * Meta del esquema anterior: si anteriorMes está vacía, usa Edu/AT del mes.
 * node --test pruebas/meta_anterior_eduat.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { metaAnteriorDelMes, liquidarComercial } from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { comercialSintetico } from "./fixtures/equipo_sintetico.mjs";

const p = structuredClone(PARAMETROS_INICIALES);

describe("meta anterior desde Edu/AT", () => {
  it("usa anteriorMes cuando hay valor", () => {
    const c = comercialSintetico({
      anteriorMes: { "2026-11": { meta: 10_000_000 } },
      metas: { "2026-11": { eduAt: 30_000_000, mision: 0, congreso: null } },
    });
    assert.equal(metaAnteriorDelMes(c, "2026-11"), 10_000_000);
  });

  it("si anteriorMes está vacío, toma Edu/AT del mes", () => {
    const c = comercialSintetico({
      anteriorMes: { "2026-11": { meta: null, produccionManual: null } },
      metas: { "2026-11": { eduAt: 30_364_286, mision: 0, congreso: null } },
    });
    assert.equal(metaAnteriorDelMes(c, "2026-11"), 30_364_286);
  });

  it("liquidarComercial en noviembre no queda pendiente si hay Edu/AT", () => {
    const c = comercialSintetico({
      tieneEsquemaAnterior: true,
      anteriorMes: {
        "2026-10": { meta: 39_000_000, produccionManual: null },
        "2026-11": { meta: null, produccionManual: null },
      },
      metas: {
        "2026-10": { eduAt: 39_000_000, mision: 0, congreso: 0 },
        "2026-11": { eduAt: 30_364_286, mision: 0, congreso: null },
      },
      satisfaccion: 80,
      serfiscal: 100,
      ofertasAprobadas: 0,
      primerasVentas: 0,
      ingresos: 0,
      retiros: 0,
    });
    const r = liquidarComercial(c, [], "2026-11", p, new Map(), new Map(), []);
    assert.equal(r.anteriorTramos?.meta, 30_364_286);
    assert.ok(!r.avisos.some((a) => /Falta la meta mensual/.test(a)));
  });
});
