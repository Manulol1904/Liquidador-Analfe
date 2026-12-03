/**
 * Perfiles de compensación: fórmulas IMR / VALOR_REF y excepción fijo (C6).
 * node --test pruebas/perfiles_comerciales.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { calcularPerfilDesdeFuente } from "../js/perfiles_comerciales.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const example = JSON.parse(readFileSync(join(root, "config/perfiles_comerciales.example.json"), "utf8"));

describe("perfiles_comerciales", () => {
  it("IMR: calcula objetivo, oportunidad, variable máxima e ingreso máximo", () => {
    const c1 = example.perfiles.find((p) => p.id === "C1");
    const r = calcularPerfilDesdeFuente(c1, example.topeVariable);
    assert.equal(r.tipo_base, "IMR");
    assert.equal(r.etiqueta_base, "IMR");
    assert.equal(r.objetivo_100, 8_000_000);
    assert.equal(r.oportunidad, 5_000_000);
    assert.equal(r.variable_maxima, Math.round(5_000_000 * 1.2));
    assert.equal(r.ingreso_maximo, 3_000_000 + Math.round(5_000_000 * 1.2));
  });

  it("VALOR_REF: etiqueta de mediana y base = valor_referencia", () => {
    const c3 = example.perfiles.find((p) => p.id === "C3");
    const r = calcularPerfilDesdeFuente(c3, example.topeVariable);
    assert.equal(r.tipo_base, "VALOR_REF");
    assert.equal(r.etiqueta_base, "Ingreso mensual objetivo (Mediana mercado)");
    assert.equal(r.base_aplicada, 6_500_000);
    assert.equal(r.objetivo_100, 6_500_000);
    assert.equal(r.oportunidad, 6_500_000 - 2_800_000);
    assert.equal(r.variable_maxima, Math.round((6_500_000 - 2_800_000) * 1.2));
    assert.equal(r.ingreso_maximo, 2_800_000 + r.variable_maxima);
  });

  it("C6 fijo: no recalcula; usa campos del JSON tal cual", () => {
    const c6 = example.perfiles.find((p) => p.id === "C6");
    const r = calcularPerfilDesdeFuente(c6, example.topeVariable);
    assert.equal(r.fijo, true);
    assert.equal(r.basico, 3_500_000);
    assert.equal(r.objetivo_100, 4_267_359);
    assert.equal(r.oportunidad, 767_359);
    assert.equal(r.variable_maxima, 920_831);
    assert.equal(r.ingreso_maximo, 4_420_831);

    // Aunque la fórmula daría otros números, fijo respeta el JSON.
    const forzado = calcularPerfilDesdeFuente({
      id: "C6",
      nombre: "C6",
      tipo_base: "IMR",
      fijo: true,
      basico: 3_500_000,
      imr: 9_000_000,
      objetivo_100: 4_000_000,
      oportunidad: 111_111,
      variable_maxima: 222_222,
      ingreso_maximo: 3_722_222,
    }, 1.2);
    assert.equal(forzado.oportunidad, 111_111);
    assert.equal(forzado.variable_maxima, 222_222);
    assert.notEqual(forzado.oportunidad, forzado.objetivo_100 - forzado.basico);
  });
});

