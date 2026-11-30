/**
 * Pieza 2 — Transición visible.
 * node --test pruebas/transicion_vista.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { liquidarMes } from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { filaTransicion, tablaTransicion, textoPorQueTransicion } from "../js/transicion_vista.js";
import { comercialSintetico, directorSintetico } from "./fixtures/equipo_sintetico.mjs";

const MES = PARAMETROS_INICIALES.periodo.meses[0];
const [ANIO, NUM_MES] = MES.split("-").map(Number);
const fecha = (dia) => new Date(Date.UTC(ANIO, NUM_MES - 1, dia, 5, 0, 0));
const ESTADO_OK = PARAMETROS_INICIALES.estados.cuentan[0];

function baseParams() {
  const p = structuredClone(PARAMETROS_INICIALES);
  p.director = { ...p.director, ...directorSintetico() };
  p.director.porMes[MES] = { metaBaseSocial: 100, cierreBaseSocial: 100, metaEduAt: 20_000_000, metaMisionReferencia: 0 };
  return p;
}

describe("transición visible", () => {
  it("anterior > nueva → esquema anterior y valor = transicion.pagada", () => {
    const p = baseParams();
    p.comerciales = [
      comercialSintetico({
        nombre: "NombreA",
        nombreFacturacion: "NombreA",
        oportunidad: 500_000,
        tieneEsquemaAnterior: true,
        metas: { [MES]: { eduAt: 100_000_000, mision: 0, congreso: 0, cultural: 0 } },
        anteriorMes: { [MES]: { meta: 10_000_000, produccionManual: null } },
      }),
    ];
    // Producción alta con tasa anterior → comisión anterior grande; score baja por meta alta → nueva baja.
    const filas = [{
      elegida: true, hoja: "Facturacion ", asesor: "NombreA", grupo: "Educación", cuenta: "41601103",
      base: 50_000_000, fecha: fecha(5), factura: "F1", estado: ESTADO_OK, comision: 0.09,
    }];
    const liq = liquidarMes(filas, [], p, MES, new Map(), []);
    const r = liq.resultados[0];
    assert.ok(r.pagoAnterior !== null);
    assert.ok(r.pagoNuevo !== null);
    assert.ok(r.pagoAnterior >= r.pagoNuevo, `esperado anterior>=nueva: ${r.pagoAnterior} vs ${r.pagoNuevo}`);
    assert.equal(r.transicion.esquema, "anterior");
    assert.equal(r.transicion.pagada, r.pagoAnterior);

    const fila = filaTransicion({ nombre: r.nombre, resultado: r, parametros: p, mes: MES });
    assert.equal(fila.pagada, r.transicion.pagada);
    assert.equal(fila.esquema, "anterior");
    assert.match(fila.porQue, /mayor/i);
    assert.match(fila.porQue, /≥/);
    assert.equal(fila.enPeriodo, true);
  });

  it("nueva > anterior → esquema nueva", () => {
    const p = baseParams();
    p.comerciales = [
      comercialSintetico({
        nombre: "NombreB",
        nombreFacturacion: "NombreB",
        oportunidad: 3_000_000,
        tieneEsquemaAnterior: true,
        satisfaccion: 100,
        serfiscal: 100,
        ofertasAprobadas: 2,
        primerasVentas: 2,
        metas: { [MES]: { eduAt: 10_000_000, mision: 0, congreso: 0, cultural: 0 } },
        anteriorMes: { [MES]: { meta: 200_000_000, produccionManual: null } },
      }),
    ];
    const filas = [{
      elegida: true, hoja: "Facturacion ", asesor: "NombreB", grupo: "Educación", cuenta: "41601103",
      base: 12_000_000, fecha: fecha(5), factura: "F2", estado: ESTADO_OK, comision: 0.05,
    }];
    const liq = liquidarMes(filas, [], p, MES, new Map(), []);
    const r = liq.resultados[0];
    assert.ok(r.pagoNuevo > r.pagoAnterior, `esperado nueva>anterior: ${r.pagoNuevo} vs ${r.pagoAnterior}`);
    assert.equal(r.transicion.esquema, "nueva");
    assert.equal(r.transicion.pagada, r.pagoNuevo);
    const fila = filaTransicion({ nombre: r.nombre, resultado: r, parametros: p, mes: MES });
    assert.equal(fila.pagada, r.transicion.pagada);
    assert.match(fila.porQue, />/);
  });

  it("sin esquema anterior: no compara", () => {
    const p = baseParams();
    p.comerciales = [
      comercialSintetico({
        nombre: "NombreC",
        nombreFacturacion: "NombreC",
        tieneEsquemaAnterior: false,
        oportunidad: 1_000_000,
        metas: { [MES]: { eduAt: 10_000_000, mision: 0, congreso: 0, cultural: 0 } },
      }),
    ];
    const filas = [{
      elegida: true, hoja: "Facturacion ", asesor: "NombreC", grupo: "Educación", cuenta: "41601103",
      base: 10_000_000, fecha: fecha(5), factura: "F3", estado: ESTADO_OK,
    }];
    const liq = liquidarMes(filas, [], p, MES, new Map(), []);
    const r = liq.resultados[0];
    const fila = filaTransicion({ nombre: r.nombre, resultado: r, parametros: p, mes: MES });
    assert.equal(fila.tieneAnterior, false);
    assert.match(fila.porQue, /Sin esquema anterior/i);
  });

  it("fuera del periodo: política nueva", () => {
    const p = baseParams();
    p.periodo.transicionDesde = MES;
    p.periodo.transicionHasta = MES;
    const mesFuera = "2027-01";
    const texto = textoPorQueTransicion({
      pagoAnterior: 1_000_000,
      pagoNuevo: 800_000,
      esquema: "nueva",
      enPeriodo: false,
      tieneAnterior: true,
    });
    assert.match(texto, /Fuera del periodo/i);
    const fake = {
      pagoAnterior: 1_000_000,
      pagoNuevo: 800_000,
      transicion: { esquema: "nueva", pagada: 800_000 },
      comercial: { tieneEsquemaAnterior: true },
    };
    const fila = filaTransicion({ nombre: "X", resultado: fake, parametros: p, mes: mesFuera });
    assert.equal(fila.enPeriodo, false);
    assert.match(fila.porQue, /Fuera del periodo/i);
  });

  it("tabla incluye director y respeta btlEntraTransicion", () => {
    const p = baseParams();
    p.anterior.btlEntraTransicion = false;
    p.comerciales = [comercialSintetico({ nombre: "NombreD", nombreFacturacion: "NombreD" })];
    const filas = [{
      elegida: true, hoja: "Facturacion ", asesor: "NombreD", grupo: "Educación", cuenta: "41601103",
      base: 5_000_000, fecha: fecha(5), factura: "F4", estado: ESTADO_OK,
    }];
    const liq = liquidarMes(filas, [], p, MES, new Map(), []);
    const tabla = tablaTransicion(liq, p, MES);
    assert.equal(tabla.btlEntraTransicion, false);
    assert.equal(tabla.enPeriodo, true);
    assert.ok(tabla.filas.some((f) => f.rol === "director"));
    assert.ok(tabla.regla.numeralVacio);
    assert.equal(tabla.regla.numeral, "Numeral por confirmar");
    tabla.filas.forEach((f) => {
      if (f.pagada !== null && f.pagada !== undefined) {
        const origen = f.rol === "director" ? liq.director : liq.resultados.find((r) => r.nombre === f.nombre);
        assert.equal(f.pagada, origen.transicion.pagada, f.nombre);
      }
    });
  });
});
