/**
 * Pieza 1 — Pagable ya vs pendiente.
 * node --test pruebas/control_pago.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { liquidarMes } from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { clasificarPago } from "../js/control_pago.js";
import { comercialSintetico, directorSintetico } from "./fixtures/equipo_sintetico.mjs";

const MES = PARAMETROS_INICIALES.periodo.meses[0];
const [ANIO, NUM_MES] = MES.split("-").map(Number);
const fecha = (dia) => new Date(Date.UTC(ANIO, NUM_MES - 1, dia, 5, 0, 0));
const ESTADO_OK = PARAMETROS_INICIALES.estados.cuentan[0];

function base() {
  const p = structuredClone(PARAMETROS_INICIALES);
  p.director = { ...p.director, ...directorSintetico() };
  p.director.porMes[MES] = { metaBaseSocial: 100, cierreBaseSocial: 100, metaEduAt: 50_000_000, metaMisionReferencia: 0 };
  // Desactivar supuestos que no aplican a estos fixtures para aislar casos.
  Object.keys(p.control.supuestosPendientes).forEach((k) => {
    p.control.supuestosPendientes[k].activo = false;
  });
  return p;
}

describe("clasificarPago", () => {
  it("sin supuestos activos: sujetoADefinicion = 0 y suma = oficial", () => {
    const p = base();
    p.comerciales = [comercialSintetico({ nombre: "NombreT", nombreFacturacion: "NombreT", oportunidad: 1_000_000 })];
    const filas = [{
      elegida: true, hoja: "Facturacion ", asesor: "NombreT", grupo: "Educación", cuenta: "41601103",
      base: 10_000_000, fecha: fecha(5), factura: "F1", estado: ESTADO_OK,
    }];
    const entradas = { filas, eventos: [], mes: MES, facturaAEvento: new Map(), filasProduccionDetalle: [] };
    const liq = liquidarMes(filas, [], p, MES, new Map(), []);
    const c = clasificarPago(liq, p, entradas);
    c.personas.forEach((per) => {
      assert.equal(per.sujetoADefinicion, 0, per.nombre);
      assert.equal(per.noControvertido + per.sujetoADefinicion, per.oficial, per.nombre);
    });
    assert.equal(c.total.sujetoADefinicion, 0);
  });

  it("margen pendiente: variante factor 0 puede bajar lo no controvertido", () => {
    const p = base();
    p.control.supuestosPendientes.margenSinValidar.activo = true;
    p.margen.factorPorDefecto = null;
    p.comerciales = [comercialSintetico({
      nombre: "NombreU",
      nombreFacturacion: "NombreU",
      oportunidad: 2_000_000,
      metas: { [MES]: { eduAt: 10_000_000, mision: 0, congreso: 0, cultural: 0 } },
    })];
    const filas = [{
      elegida: true, hoja: "Facturacion ", asesor: "NombreU", grupo: "Educación", cuenta: "41601103",
      base: 12_000_000, fecha: fecha(5), factura: "F2", estado: ESTADO_OK,
    }];
    const entradas = { filas, eventos: [], mes: MES, facturaAEvento: new Map(), filasProduccionDetalle: [] };
    const liq = liquidarMes(filas, [], p, MES, new Map(), []);
    const edu = liq.resultados[0].detalleFacturas.filter((f) => f.productoClave === "eduAt" && f.elegible);
    assert.ok(edu.some((f) => f.margenEvento === null));
    const c = clasificarPago(liq, p, entradas);
    const per = c.personas.find((x) => x.nombre === "NombreU");
    assert.equal(per.oficial, liq.resultados[0].pagoAjustado ?? liq.resultados[0].transicion.pagada);
    assert.ok(per.noControvertido <= per.oficial);
    assert.equal(per.noControvertido + per.sujetoADefinicion, per.oficial);
  });

  it("anticipos 27209 no bajan lo no controvertido (ya validados)", () => {
    const p = base();
    p.control.supuestosPendientes.margenSinValidar.activo = true;
    p.margen.factorPorDefecto = null;
    p.comerciales = [comercialSintetico({
      nombre: "NombreAnt",
      nombreFacturacion: "NombreAnt",
      oportunidad: 2_000_000,
      metas: { [MES]: { eduAt: 10_000_000, mision: 0, congreso: 0, cultural: 0 } },
    })];
    const filas = [{
      elegida: true, hoja: "Facturacion ", asesor: "NombreAnt", grupo: "Educación", cuenta: "27209001 Ant. bolos",
      base: 8_000_000, fecha: fecha(5), factura: "A1", estado: ESTADO_OK,
    }];
    const entradas = { filas, eventos: [], mes: MES, facturaAEvento: new Map(), filasProduccionDetalle: [] };
    const liq = liquidarMes(filas, [], p, MES, new Map(), []);
    const c = clasificarPago(liq, p, entradas);
    const per = c.personas.find((x) => x.nombre === "NombreAnt");
    assert.equal(per.sujetoADefinicion, 0);
    assert.equal(per.noControvertido, per.oficial);
    assert.ok(!per.motivos.some((m) => m.codigo === "margenSinValidar"));
  });

  it("director incluido en el consolidado", () => {
    const p = base();
    p.comerciales = [comercialSintetico({ nombre: "NombreV", nombreFacturacion: "NombreV" })];
    const filas = [{
      elegida: true, hoja: "Facturacion ", asesor: "NombreV", grupo: "Educación", cuenta: "41601103",
      base: 5_000_000, fecha: fecha(5), factura: "F3", estado: ESTADO_OK,
    }];
    const entradas = { filas, eventos: [], mes: MES, facturaAEvento: new Map(), filasProduccionDetalle: [] };
    const liq = liquidarMes(filas, [], p, MES, new Map(), []);
    const c = clasificarPago(liq, p, entradas);
    assert.ok(c.personas.some((x) => x.rol === "director"));
  });
});
