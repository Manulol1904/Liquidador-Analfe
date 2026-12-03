import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  congresoAplicaEnMes,
  cumplimientoVentas,
  factorCurva,
  factorMargen,
  liquidarBtl,
  liquidarComercial,
  porcentajeBtl,
  puntosIndicador,
} from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { comercialSintetico } from "./fixtures/equipo_sintetico.mjs";

const p = structuredClone(PARAMETROS_INICIALES);

describe("curva 5.8", () => {
  it("bloquea por debajo de 80 e interpola en las anclas", () => {
    assert.equal(factorCurva(79.99, p.curva), 0);
    assert.equal(factorCurva(80, p.curva), 0.7);
    assert.ok(Math.abs(factorCurva(85, p.curva) - 0.8) < 1e-9);
    assert.equal(factorCurva(120, p.curva), 1.2);
    assert.equal(factorCurva(130, p.curva), 1.2);
  });
});

describe("margen de Educacion", () => {
  it("respeta los bordes 9.99 %, 10 %, 20 % y 20.01 %", () => {
    assert.equal(factorMargen(0.0999, p.margen), 0);
    assert.equal(factorMargen(0.10, p.margen), 0.9);
    assert.equal(factorMargen(0.20, p.margen), 0.9);
    assert.equal(factorMargen(0.2001, p.margen), 1);
  });
});

describe("puntos y topes por producto", () => {
  it("puntos = peso x cumplimiento y la regla del 100 % deja 0 bajo meta", () => {
    assert.equal(puntosIndicador(20, 0.99, 1.2, true), 0);
    assert.equal(puntosIndicador(20, 1, 1.2, true), 20);
    assert.equal(puntosIndicador(20, 1.3, 1.2, false), 24);
  });

  it("tope por producto 120 % y Congreso 100 %", () => {
    const ventas = { eduAt: 130, congreso: 150 };
    const metas = { eduAt: 100, congreso: 100 };
    const r = cumplimientoVentas(ventas, metas, 1, 1.2);
    assert.ok(Math.abs(r.cumplimiento - 1.1) < 1e-9);
    assert.equal(r.detalle.find((item) => item.producto === "eduAt")?.elegible, 1.2);
    assert.equal(r.detalle.find((item) => item.producto === "congreso")?.elegible, 1);
  });
});

describe("Congreso solo mayo–julio", () => {
  it("aplica en 05/06/07 y no en oct–dic", () => {
    assert.equal(congresoAplicaEnMes("2026-05", p), true);
    assert.equal(congresoAplicaEnMes("2026-06", p), true);
    assert.equal(congresoAplicaEnMes("2026-07", p), true);
    assert.equal(congresoAplicaEnMes("2026-10", p), false);
    assert.equal(congresoAplicaEnMes("2026-11", p), false);
    assert.equal(congresoAplicaEnMes("2026-12", p), false);
  });

  it("en noviembre meta y venta de Congreso quedan en 0 (no entran a 5.4)", () => {
    const comercial = comercialSintetico({
      nombre: "Prueba Congreso",
      metas: {
        "2026-10": { eduAt: 10_000_000, mision: 0, congreso: 5_000_000 },
        "2026-11": { eduAt: 10_000_000, mision: 0, congreso: 5_000_000 },
        "2026-12": { eduAt: 0, mision: 0, congreso: 0 },
      },
    });
    const filas = [{
      elegida: true,
      hoja: "Facturacion ",
      asesor: "Prueba Congreso",
      grupo: "Congreso",
      cuenta: "4160 Congreso Nacional",
      base: 2_000_000,
      fecha: new Date(Date.UTC(2026, 10, 10, 5, 0, 0)),
      estado: p.estados.cuentan[0],
      factura: "C1",
    }];
    const r = liquidarComercial(comercial, filas, "2026-11", p, new Map(), new Map(), [], []);
    assert.equal(r.metas.congreso, 0);
    assert.equal(r.ventas.congreso, 0);
    assert.equal((r.detalleVentas || []).some((d) => d.producto === "congreso"), false);
  });
});

describe("BTL exacto en 5 / 10 / 15", () => {
  it("comercial usa la tabla esperada en los bordes", () => {
    assert.equal(porcentajeBtl(0.05, 0.95, "comercial", p), p.btlComercial.cump90Margen5);
    assert.equal(porcentajeBtl(0.10, 0.95, "comercial", p), p.btlComercial.cump90Margen10);
    assert.equal(porcentajeBtl(0.15, 0.95, "comercial", p), p.btlComercial.cump90Margen15);
    assert.equal(porcentajeBtl(0.05, 1, "comercial", p), p.btlComercial.cump100Margen5);
    assert.equal(porcentajeBtl(0.10, 1, "comercial", p), p.btlComercial.cump100Margen10);
    assert.equal(porcentajeBtl(0.15, 1, "comercial", p), p.btlComercial.cump100Margen15);
  });

  it("director cambia de banda en 10 % y conserva 15 % en la banda media actual", () => {
    assert.equal(porcentajeBtl(0.05, 0.95, "director", p), 0);
    assert.equal(porcentajeBtl(0.10, 0.95, "director", p), p.btlDirector.cump90);
    assert.equal(porcentajeBtl(0.15, 0.95, "director", p), p.btlDirector.cump90);
    assert.equal(porcentajeBtl(0.10, 1, "director", p), p.btlDirector.cump100MargenMedio);
    assert.equal(porcentajeBtl(0.15, 1, "director", p), p.btlDirector.cump100MargenMedio);
    assert.equal(porcentajeBtl(0.1501, 1, "director", p), p.btlDirector.cump100MargenAlto);
  });
});

describe("BTL topes y salvaguarda", () => {
  const parametros = structuredClone(p);
  parametros.costos.ica = 0;
  parametros.costos.gmf = 0;

  it("aplica tope anual a comercial y director", () => {
    const evento = { ingreso: 1_000, costo: 0, utilidadPresupuestada: 500 };
    const r = liquidarBtl(evento, {
      participantes: [{ nombre: "Comercial A", imr: 100, score: 100, pagado: 150, porcentaje: 1 }],
      imrDirector: 100,
      scoreDirector: 100,
      pagadoDirector: 90,
      condiciones: { participacionComercial: true, participacionDirector: true, cierre: true, recaudo: true, satisfaccion: true },
    }, parametros);
    assert.equal(Math.round(r.pagoComercial * 100) / 100, 50);
    assert.equal(Math.round(r.pagoDirector * 100) / 100, 10);
  });

  it("la salvaguarda deja comerciales + director en 25 % de la utilidad", () => {
    const evento = { ingreso: 100, costo: 0, utilidadPresupuestada: 50 };
    const r = liquidarBtl(evento, {
      participantes: [{ nombre: "Comercial A", imr: 100, score: 100, pagado: 0, porcentaje: 1 }],
      imrDirector: 100,
      scoreDirector: 100,
      pagadoDirector: 0,
      condiciones: { participacionComercial: true, participacionDirector: true, cierre: true, recaudo: true, satisfaccion: true },
    }, parametros);
    assert.equal(r.topeSalvaguarda, 25);
    assert.ok(Math.abs((r.pagoComercial + r.pagoDirector) - 25) < 1e-9);
    assert.ok(r.factorSalvaguarda < 1);
  });
});
