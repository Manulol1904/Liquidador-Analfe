/**
 * Escenario «Misión internacional al % de lo producido» (solo política nueva) y candado de la pestaña.
 * node --test pruebas/escenario_mision.test.mjs
 * Datos inventados. Simulación. No es un pago oficial.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { liquidarMes, factorMisionPoliticaNueva } from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { compararEscenarioMision, parametrosEscenarioMision } from "../js/escenarios.js";
import { candadoConfigurado, derivarHash, desbloquear, estaDesbloqueado, bloquear, nuevaSal, verificarClave } from "../js/candado.js";
import { comercialSintetico, directorSintetico } from "./fixtures/equipo_sintetico.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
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

/** Dos comerciales inventados: Nombre01 con mucha Misión, Nombre02 sin Misión. */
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

const conFactor = (p, factor) => {
  const copia = structuredClone(p);
  copia.escenarios.misionInternacional.factor = factor;
  return copia;
};

describe("escenario Misión internacional (solo política nueva)", () => {
  it("la liquidación oficial sigue con Misión al 100 % (factorPoliticaNueva = 1)", () => {
    assert.equal(PARAMETROS_INICIALES.mision.factorPoliticaNueva, 1);
    assert.equal(factorMisionPoliticaNueva(PARAMETROS_INICIALES), 1);
    const { p, entradas } = escenarioSintetico();
    const sinClave = structuredClone(p);
    delete sinClave.mision.factorPoliticaNueva;
    const a = liquidarMes(entradas.filas, [], p, MES, new Map(), []);
    const b = liquidarMes(entradas.filas, [], sinClave, MES, new Map(), []);
    assert.equal(a.resultados[0].ventas.mision, 50_000_000);
    assert.deepEqual(a.resultados.map((r) => r.transicion.pagada), b.resultados.map((r) => r.transicion.pagada));
  });

  it("los valores del bloque escenarios vienen de parametros.js (10 %, política nueva)", () => {
    assert.deepEqual(PARAMETROS_INICIALES.escenarios.misionInternacional, { factor: 0.1, aplicaA: "politicaNueva" });
  });

  it("factor 1,0 → el escenario da exactamente lo actual, al peso", () => {
    const { p, entradas } = escenarioSintetico();
    const r = compararEscenarioMision(entradas, conFactor(p, 1));
    assert.equal(r.filas.length, 3);
    r.filas.forEach((fila) => {
      assert.equal(fila.scoreEscenario, fila.scoreActual, fila.nombre);
      assert.equal(fila.pagoEscenario, fila.pagoActual, fila.nombre);
      assert.equal(fila.diferencia, 0, fila.nombre);
    });
    assert.equal(r.total.diferencia, 0);
  });

  it("factor 0,10 → Misión entra al 10 % de lo producido y baja el cumplimiento de ventas como se espera", () => {
    const { p, entradas } = escenarioSintetico();
    const r = compararEscenarioMision(entradas, conFactor(p, 0.1));
    const a = r.actual.resultados[0];
    const b = r.escenario.resultados[0];
    assert.equal(a.ventas.mision, 50_000_000);
    assert.equal(b.ventas.mision, 5_000_000);
    // Cálculo independiente: Σ peso × min(venta / meta, topeProducto); peso = meta / Σ metas.
    const tope = p.topeProducto;
    const esperado = (mision) => (20 / 60) * Math.min(22_000_000 / 20_000_000, tope) + (40 / 60) * Math.min(mision / 40_000_000, tope);
    assert.ok(Math.abs(a.cumplimientoPonderado - esperado(50_000_000)) < 1e-12);
    assert.ok(Math.abs(b.cumplimientoPonderado - esperado(5_000_000)) < 1e-12);
    assert.ok(Math.abs(b.puntos.ventas - p.pesos.ventas * Math.min(esperado(5_000_000), p.topeIndicador)) < 1e-9);
    assert.ok(b.score < a.score);
    // Sin Misión, Nombre02 no cambia.
    assert.equal(r.escenario.resultados[1].score, r.actual.resultados[1].score);
    // El director suma la Misión del equipo con el mismo factor.
    assert.equal(r.escenario.director.ventasEquipo.mision, 5_000_000);
    assert.equal(r.actual.director.ventasEquipo.mision, 50_000_000);
    const filaUno = r.filas.find((f) => f.nombre === "Nombre01");
    assert.equal(filaUno.misionProducida, 50_000_000);
    assert.equal(filaUno.nuevaEscenario, b.pagoNuevo);
  });

  it("el esquema anterior no cambia (unidades × valor por misión), ni para comerciales ni para el director", () => {
    const { p, entradas } = escenarioSintetico();
    const r = compararEscenarioMision(entradas, conFactor(p, 0.1));
    r.actual.resultados.forEach((a, i) => {
      const b = r.escenario.resultados[i];
      assert.equal(b.pagoAnterior, a.pagoAnterior);
      assert.equal(b.anteriorTramos.produccion, a.anteriorTramos.produccion);
      assert.deepEqual(b.anteriorTramos.mision.valor, a.anteriorTramos.mision.valor);
    });
    assert.equal(r.actual.resultados[0].anteriorTramos.mision.valor, 3 * p.mision.valorFacturaAnterior);
    assert.equal(r.escenario.director.pagoAnterior, r.actual.director.pagoAnterior);
    assert.equal(r.escenario.director.anterior.base, r.actual.director.anterior.base);
  });

  it("en la transición cada lado paga el mayor de los dos esquemas", () => {
    const { p, entradas } = escenarioSintetico();
    const r = compararEscenarioMision(entradas, conFactor(p, 0.1));
    r.filas.forEach((f) => {
      const mayor = Math.max(f.nuevaEscenario ?? -Infinity, f.anterior ?? -Infinity);
      assert.equal(f.pagoEscenario, mayor, f.nombre);
    });
  });

  it("no modifica los parámetros oficiales y rechaza aplicaA distinto de politicaNueva", () => {
    const { p } = escenarioSintetico();
    const antes = JSON.stringify(p);
    const b = parametrosEscenarioMision(p);
    assert.equal(b.mision.factorPoliticaNueva, 0.1);
    assert.equal(JSON.stringify(p), antes);
    const otro = structuredClone(p);
    otro.escenarios.misionInternacional.aplicaA = "ambos";
    assert.throws(() => parametrosEscenarioMision(otro), /política nueva/);
    const vacio = structuredClone(p);
    vacio.escenarios.misionInternacional.factor = null;
    assert.throws(() => parametrosEscenarioMision(vacio), /factor/);
  });
});

describe("candado de la pestaña (PBKDF2-SHA-256, solo sesión)", () => {
  // Clave desechable generada en cada corrida; no queda en ningún archivo.
  const clave = `prueba-${globalThis.crypto.randomUUID()}`;

  it("sin hash configurado no abre con nada (no hay clave por defecto)", async () => {
    const vacio = { algoritmo: "PBKDF2-SHA-256", iteraciones: 1000, sal: "", hash: "" };
    assert.equal(candadoConfigurado(vacio), false);
    assert.equal(await verificarClave(clave, vacio), false);
    assert.equal(await verificarClave("", vacio), false);
  });

  it("rechaza la clave equivocada y acepta la correcta; el desbloqueo vive en memoria", async () => {
    const sal = nuevaSal();
    const config = { algoritmo: "PBKDF2-SHA-256", iteraciones: 2000, sal, hash: await derivarHash(clave, sal, 2000) };
    assert.equal(candadoConfigurado(config), true);
    assert.equal(await verificarClave(`${clave}x`, config), false);
    assert.equal(await verificarClave(clave.toUpperCase(), config), false);
    assert.equal(await verificarClave(clave, config), true);
    bloquear();
    assert.equal(await desbloquear("otra", config), false);
    assert.equal(estaDesbloqueado(), false);
    assert.equal(await desbloquear(clave, config), true);
    assert.equal(estaDesbloqueado(), true);
    bloquear();
    assert.equal(estaDesbloqueado(), false);
  });

  it("el hash coincide con un vector PBKDF2-SHA-256 conocido (RFC 7914 §11)", async () => {
    const sal = Buffer.from("salt").toString("base64");
    const hash = await derivarHash("passwd", sal, 1);
    assert.equal(Buffer.from(hash, "base64").toString("hex"), "55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc");
  });

  it("herramientas/clave_escenarios.mjs genera sal + hash verificables y no imprime la clave", async () => {
    const salida = spawnSync(process.execPath, [path.join(RAIZ, "herramientas", "clave_escenarios.mjs")], { input: `${clave}\n`, encoding: "utf8" });
    assert.equal(salida.status, 0, salida.stderr);
    assert.ok(!salida.stdout.includes(clave));
    const json = JSON.parse(salida.stdout.slice(salida.stdout.indexOf("{"), salida.stdout.indexOf("}") + 1));
    assert.equal(await verificarClave(clave, json), true);
    assert.equal(await verificarClave("equivocada", json), false);
  });

  it("la herramienta rechaza claves cortas", () => {
    const salida = spawnSync(process.execPath, [path.join(RAIZ, "herramientas", "clave_escenarios.mjs")], { input: "corta\n", encoding: "utf8" });
    assert.notEqual(salida.status, 0);
  });
});
