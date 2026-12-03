/**
 * Carga Excel Asociaciones & Retiros → baseInicio + ingresos/retiros.
 * node --test pruebas/base_social_carga.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  aplicarBaseSocialAsesores,
  interpretarEncabezadosBaseSocial,
  leerBaseSocialDesdeMatriz,
  numeroMesDesdeTexto,
} from "../js/base_social_carga.js";
import { baseSocialInicioDelMes, liquidarComercial } from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { comercialSintetico } from "./fixtures/equipo_sintetico.mjs";

describe("encabezados base social", () => {
  it("lee meses desde Base Oct. / Retiros Nov. / Ingreso Noviembre", () => {
    assert.equal(numeroMesDesdeTexto("Base Oct."), 10);
    assert.equal(numeroMesDesdeTexto("Retiros Nov."), 11);
    assert.equal(numeroMesDesdeTexto("Ingreso Noviembre"), 11);
    assert.equal(numeroMesDesdeTexto("Base Noviembre "), 11);
  });

  it("interpreta la fila de encabezados del Excel real", () => {
    const meta = interpretarEncabezadosBaseSocial(
      ["ASESOR ", "Base Oct. ", "Retiros Nov.", "Ingreso Noviembre", "Base Noviembre "],
      2026,
    );
    assert.equal(meta.ok, true);
    assert.equal(meta.mesBase, "2026-10");
    assert.equal(meta.mesMovimiento, "2026-11");
    assert.equal(meta.mapa.asesor, 0);
    assert.equal(meta.mapa.baseInicio, 1);
    assert.equal(meta.mapa.retiros, 2);
    assert.equal(meta.mapa.ingresos, 3);
    assert.equal(meta.mapa.cierre, 4);
  });
});

describe("leer y aplicar Asociaciones & Retiros", () => {
  const matriz = [
    ["ASESOR ", "Base Oct. ", "Retiros Nov.", "Ingreso Noviembre", "Base Noviembre "],
    ["Hernando Rozo", 99, 1, 0, 98],
    ["Tatiana Acuña", 79, 0, 0, 79],
    ["Carolina Gómez ", 86, 0, 2, 88],
    ["Total ", 570, 1, 3, 572],
  ];

  it("parsea filas y total del equipo", () => {
    const leido = leerBaseSocialDesdeMatriz(matriz, 2026);
    assert.equal(leido.ok, true);
    assert.equal(leido.mesMovimiento, "2026-11");
    assert.equal(leido.filas.length, 3);
    assert.equal(leido.filas[0].asesor, "Hernando Rozo");
    assert.equal(leido.filas[0].baseInicio, 99);
    assert.equal(leido.filas[0].retiros, 1);
    assert.equal(leido.filas[0].ingresos, 0);
    assert.equal(leido.total.cierre, 572);
  });

  it("asigna base Oct + movimientos Nov y liquida cierre correcto", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    p.comerciales = [
      comercialSintetico({ nombre: "Hernando Rozo", nombreFacturacion: "Hernando Rozo", baseSocialInicial: 100 }),
      comercialSintetico({ nombre: "Tatiana Acuña", nombreFacturacion: "Tatiana Acuña", baseSocialInicial: 79 }),
      comercialSintetico({
        nombre: "Carolina Gómez",
        nombreFacturacion: "Carolina Gomez",
        baseSocialInicial: 87,
      }),
    ];
    const leido = leerBaseSocialDesdeMatriz(matriz, 2026);
    const aplicado = aplicarBaseSocialAsesores(p, leido);
    assert.equal(aplicado.aplicados, 3);
    assert.equal(aplicado.sinMatch.length, 0);
    assert.equal(p.director.porMes["2026-11"].cierreBaseSocial, 572);

    const hernando = p.comerciales[0];
    assert.equal(hernando.baseSocialMes["2026-11"].baseInicio, 99);
    assert.equal(hernando.baseSocialMes["2026-11"].retiros, 1);
    assert.equal(hernando.baseSocialMes["2026-11"].ingresos, 0);
    assert.equal(baseSocialInicioDelMes(hernando, "2026-11", p), 99);

    const r = liquidarComercial(hernando, [], "2026-11", p, new Map(), new Map(), [], []);
    assert.equal(r.baseSocial.baseInicio, 99);
    assert.equal(r.baseSocial.retiros, 1);
    assert.equal(r.baseSocial.ingresos, 0);
    assert.equal(r.baseSocial.cierre, 98);
  });
});
