/**
 * Escenario B: Misión al % en meta y ejecución (solo política nueva).
 * node --test pruebas/escenario_mision_b.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import {
  compararEscenarioMision,
  compararEscenarioMisionMetaYEjecucion,
  compararEscenariosCompleto,
  parametrosEscenarioMisionMetaYEjecucion,
} from "../js/escenarios.js";
import { comercialSintetico, directorSintetico } from "./fixtures/equipo_sintetico.mjs";

const MES = PARAMETROS_INICIALES.periodo.meses[0];
const [ANIO, NUM_MES] = MES.split("-").map(Number);
const fecha = (dia) => new Date(Date.UTC(ANIO, NUM_MES - 1, dia, 5, 0, 0));
const ESTADO_OK = PARAMETROS_INICIALES.estados.cuentan[0];

function metasMes(eduAt, mision) {
  return Object.fromEntries(PARAMETROS_INICIALES.periodo.meses.map((mes, i) => [mes, i === 0 ? { eduAt, mision, congreso: 0, cultural: 0 } : { eduAt: 0, mision: 0, congreso: 0, cultural: 0 }]));
}

function anteriorMes(meta) {
  return Object.fromEntries(PARAMETROS_INICIALES.periodo.meses.map((mes, i) => [mes, { meta: i === 0 ? meta : 0, produccionManual: null }]));
}

function escenarioSintetico() {
  const p = structuredClone(PARAMETROS_INICIALES);
  p.comerciales = [
    comercialSintetico({ nombre: "Nombre01", nombreFacturacion: "Nombre01", oportunidad: 3_000_000, metas: metasMes(20_000_000, 40_000_000), anteriorMes: anteriorMes(200_000_000) }),
    comercialSintetico({ nombre: "Nombre02", nombreFacturacion: "Nombre02", oportunidad: 2_000_000, metas: metasMes(20_000_000, 0), anteriorMes: anteriorMes(200_000_000) }),
  ];
  p.director = { ...p.director, ...directorSintetico(), oportunidad: 4_000_000 };
  p.director.porMes[MES] = { metaBaseSocial: 200, cierreBaseSocial: 210, metaEduAt: 40_000_000, metaMisionReferencia: 40_000_000 };
  const eduAt = (asesor, factura, base) => ({ elegida: true, hoja: "Facturación", asesor, grupo: "Educación", cuenta: "41600511", base, factura, fecha: fecha(5), estado: ESTADO_OK, comision: 0.05 });
  const mision = (asesor, factura, base, cantidad = 1) => ({ elegida: false, hoja: "Misión Int.", asesor, grupo: "Misión Internacional", cuenta: "41703001 Ingreso Misión Internacional", base, cantidad, factura, fecha: fecha(8), estado: ESTADO_OK });
  const filas = [
    eduAt("Nombre01", "S1", 22_000_000),
    eduAt("Nombre02", "S2", 24_000_000),
    mision("Nombre01", "S3", 30_000_000, 2),
    mision("Nombre01", "S4", 20_000_000, 1),
  ];
  return { p, entradas: { filas, eventos: [], mes: MES, facturaAEvento: new Map(), filasProduccionDetalle: [] } };
}

describe("escenario B Misión meta y ejecución", () => {
  it("defaults: aplicaMetaDirector false; A sin cambios de contrato", () => {
    assert.equal(PARAMETROS_INICIALES.escenarios.misionMetaYEjecucion.aplicaMetaDirector, false);
    assert.equal(PARAMETROS_INICIALES.escenarios.misionMetaYEjecucion.factorEjecucion, 0.1);
    assert.equal(PARAMETROS_INICIALES.escenarios.misionMetaYEjecucion.factorMeta, 0.1);
  });

  it("con factores = 1, A y B dan exactamente la oficial (diferencia 0)", () => {
    const { p, entradas } = escenarioSintetico();
    p.escenarios.misionInternacional.factor = 1;
    p.escenarios.misionMetaYEjecucion.factorEjecucion = 1;
    p.escenarios.misionMetaYEjecucion.factorMeta = 1;
    const completo = compararEscenariosCompleto(entradas, p);
    completo.filas.forEach((f) => {
      assert.equal(f.difA, 0, `A ${f.nombre}`);
      assert.equal(f.difB, 0, `B ${f.nombre}`);
      assert.equal(f.pagoA, f.oficial, f.nombre);
      assert.equal(f.pagoB, f.oficial, f.nombre);
    });
    assert.equal(completo.total.difA, 0);
    assert.equal(completo.total.difB, 0);
  });

  it("con factorMeta = factorEjecucion, el cumplimiento de Misión coincide con el oficial", () => {
    const { p, entradas } = escenarioSintetico();
    p.escenarios.misionMetaYEjecucion.factorEjecucion = 0.1;
    p.escenarios.misionMetaYEjecucion.factorMeta = 0.1;
    const b = compararEscenarioMisionMetaYEjecucion(entradas, p);
    const oficial = b.actual.resultados[0];
    const esc = b.escenario.resultados[0];
    assert.equal(oficial.ventas.mision, 50_000_000);
    assert.equal(esc.ventas.mision, 5_000_000);
    assert.equal(oficial.metas.mision, 40_000_000);
    assert.equal(esc.metas.mision, 4_000_000);
    const cumpOf = oficial.ventas.mision / oficial.metas.mision;
    const cumpB = esc.ventas.mision / esc.metas.mision;
    assert.ok(Math.abs(cumpOf - cumpB) < 1e-12);
    // Nombre02 sin misión: meta 0 sigue 0
    assert.equal(b.escenario.resultados[1].metas.mision, 0);
  });

  it("no escala meta del director si aplicaMetaDirector es false", () => {
    const { p } = escenarioSintetico();
    p.escenarios.misionMetaYEjecucion.aplicaMetaDirector = false;
    const copia = parametrosEscenarioMisionMetaYEjecucion(p, MES);
    assert.equal(copia.director.porMes[MES].metaMisionReferencia, 40_000_000);
    p.escenarios.misionMetaYEjecucion.aplicaMetaDirector = true;
    const copia2 = parametrosEscenarioMisionMetaYEjecucion(p, MES);
    assert.equal(copia2.director.porMes[MES].metaMisionReferencia, 4_000_000);
  });

  it("el escenario A sigue igual que antes (compararEscenarioMision)", () => {
    const { p, entradas } = escenarioSintetico();
    const a = compararEscenarioMision(entradas, p);
    assert.equal(a.actual.resultados[0].ventas.mision, 50_000_000);
    assert.equal(a.escenario.resultados[0].ventas.mision, 5_000_000);
    assert.equal(a.filas.length, 3);
  });

  it("totales del consolidado cuadran por suma", () => {
    const { p, entradas } = escenarioSintetico();
    const c = compararEscenariosCompleto(entradas, p);
    const sum = (clave) => c.filas.reduce((s, f) => s + (Number(f[clave]) || 0), 0);
    assert.equal(c.total.oficial, sum("oficial"));
    assert.equal(c.total.pagoA, sum("pagoA"));
    assert.equal(c.total.pagoB, sum("pagoB"));
  });

  it("no modifica parámetros oficiales", () => {
    const { p } = escenarioSintetico();
    const antes = JSON.stringify(p);
    parametrosEscenarioMisionMetaYEjecucion(p, MES);
    assert.equal(JSON.stringify(p), antes);
  });
});
