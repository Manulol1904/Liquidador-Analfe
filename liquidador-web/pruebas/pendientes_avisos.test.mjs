/**
 * Pieza 5 / 5.1 — Pendientes y avisos de carga; correcciones apagadas.
 * node --test pruebas/pendientes_avisos.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { liquidarMes, produccionMisionNueva } from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { analizarAvisosProduccion } from "../js/avisos_carga.js";
import { registrarPendientes } from "../js/pendientes.js";
import { comercialSintetico, directorSintetico } from "./fixtures/equipo_sintetico.mjs";

const MES = PARAMETROS_INICIALES.periodo.meses[0];
const [ANIO, NUM_MES] = MES.split("-").map(Number);
const fecha = (dia) => new Date(Date.UTC(ANIO, NUM_MES - 1, dia, 5, 0, 0));
const ESTADO_OK = PARAMETROS_INICIALES.estados.cuentan[0];

describe("avisos de carga (5.1)", () => {
  it("detecta Misión con estado que no cuenta y BTL en dos sitios", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    const filas = [
      { hoja: "Misión Int. ", asesor: "A", grupo: "Misión Internacional", cuenta: "41703001", base: 15_500_000, estado: "NO CANCELADA", factura: "M1", fecha: fecha(5) },
      { hoja: "Facturacion ", asesor: "A", grupo: "BTL", cuenta: "41702001", base: 1_000_000, estado: ESTADO_OK, factura: "B1", fecha: fecha(5) },
      { hoja: "BTL ", asesor: "A", grupo: "BTL", cuenta: "41702001", base: 1_000_000, estado: ESTADO_OK, factura: "B1", fecha: fecha(5) },
      { hoja: "Facturacion ", asesor: "", grupo: "Educación", cuenta: "41601103", base: 9_000_000, estado: ESTADO_OK, factura: "", fecha: fecha(5) },
    ];
    const r = analizarAvisosProduccion(filas, MES, p, { sinHoja4: true });
    assert.ok(r.casos.some((c) => c.codigo === "misionNoCanceladaNueva"));
    assert.ok(r.casos.some((c) => c.codigo === "btlDobleUbicacion"));
    assert.ok(r.casos.some((c) => c.codigo === "sinHoja4"));
    assert.ok(r.textos.some((t) => /subtotal/i.test(t)));
  });
});

describe("registro de pendientes", () => {
  it("sin casos mínimos muestra lista (tasa BTL / meta director) o vacío controlado", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    p.comerciales = [comercialSintetico({ nombre: "NombreP", documento: "123" })];
    p.director = { ...p.director, ...directorSintetico() };
    const reg = registrarPendientes({ resultados: [], director: { avisos: [] }, btl: [] }, p, { avisosCarga: { casos: [] } });
    assert.equal(reg.sinPendientes, false);
    assert.ok(reg.casos.some((c) => c.codigo === "tasaBtlAnterior" || c.codigo === "misionMeta" || c.codigo === "aplicaMetaDirector"));
  });

  it("incluye Edu/AT sin margen y avisos de carga", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    const liquidacion = {
      resultados: [{
        nombre: "NombreQ",
        faltantes: ["meta Edu/AT"],
        avisos: [],
        detalleFacturas: [{ productoClave: "eduAt", elegible: true, margenEvento: null, ventaReconocida: 3_000_000 }],
      }],
      director: { avisos: [] },
      btl: [],
    };
    const reg = registrarPendientes(liquidacion, p, {
      avisosCarga: { casos: [{ codigo: "sinHoja4", texto: "Sin Hoja4", impacto: null, quienDecide: "Financiera", accion: "x" }] },
    });
    assert.ok(reg.casos.some((c) => c.codigo === "faltante"));
    assert.ok(reg.casos.some((c) => c.codigo === "margenSinValidar"));
    assert.ok(reg.casos.some((c) => c.codigo === "sinHoja4"));
  });
});

describe("correcciones propuestas apagadas", () => {
  it("con todo en false, produccionMisionNueva sigue sumando NO CANCELADA", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    assert.equal(p.correccionesPropuestas.misionNuevaSoloCuentan, false);
    const comercial = comercialSintetico({ nombre: "NombreR", nombreFacturacion: "NombreR" });
    const filas = [
      { asesor: "NombreR", grupo: "Misión Internacional", cuenta: "41703001", base: 10_000_000, estado: ESTADO_OK, fecha: fecha(5), factura: "OK" },
      { asesor: "NombreR", grupo: "Misión Internacional", cuenta: "41703001", base: 5_000_000, estado: "NO CANCELADA", fecha: fecha(6), factura: "NO" },
    ];
    const a = produccionMisionNueva(filas, comercial, MES, p);
    assert.equal(a.produccion, 15_000_000);
    const pOn = structuredClone(p);
    pOn.correccionesPropuestas.misionNuevaSoloCuentan = true;
    const b = produccionMisionNueva(filas, comercial, MES, pOn);
    assert.equal(b.produccion, 10_000_000);
  });

  it("liquidarMes con flags apagados no cambia frente a copia sin bloque correcciones", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    p.comerciales = [comercialSintetico({ nombre: "NombreS", nombreFacturacion: "NombreS" })];
    p.director = { ...p.director, ...directorSintetico() };
    p.director.porMes[MES] = { metaBaseSocial: 100, cierreBaseSocial: 100, metaEduAt: 20_000_000, metaMisionReferencia: 0 };
    const filas = [{
      elegida: true, hoja: "Facturacion ", asesor: "NombreS", grupo: "Educación", cuenta: "41601103",
      base: 8_000_000, fecha: fecha(5), factura: "F1", estado: ESTADO_OK,
    }];
    const a = liquidarMes(filas, [], p, MES, new Map(), []);
    const p2 = structuredClone(p);
    Object.keys(p2.correccionesPropuestas).forEach((k) => { p2.correccionesPropuestas[k] = false; });
    const b = liquidarMes(filas, [], p2, MES, new Map(), []);
    assert.deepEqual(
      a.resultados.map((r) => r.transicion.pagada),
      b.resultados.map((r) => r.transicion.pagada)
    );
    assert.equal(a.director.transicion.pagada, b.director.transicion.pagada);
  });
});
