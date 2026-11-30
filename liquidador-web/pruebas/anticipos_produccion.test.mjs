/**
 * Cuentas 27 / anticipos 27209:
 * por defecto entran a ambas políticas; los selectores pueden excluirlos.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  produccionAnterior,
  produccionTotalMes,
  comisionAnteriorTramos,
  esCuentaAnticipo,
  cuentaFilaAnticipo,
  ventaEduAtReconocida,
  liquidarComercial,
} from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";

const mes = "2026-10";
const fecha = new Date(2026, 9, 15);

function params(extraAnticipos = {}) {
  const p = structuredClone(PARAMETROS_INICIALES);
  p.anticipos = { ...p.anticipos, ...extraAnticipos };
  return p;
}

function fila(extra = {}) {
  return {
    elegida: true,
    hoja: "Facturacion",
    asesor: "Nombre14 Nombre44",
    grupo: "Educación",
    fecha,
    base: 1000,
    cuenta: "41600511",
    estado: "CANCELADA",
    ...extra,
  };
}

const comercial = {
  nombre: "Nombre14 Nombre44",
  nombreFacturacion: "Nombre14 Nombre44",
  basico: 1_000_000,
  oportunidad: 500_000,
  tieneEsquemaAnterior: true,
  baseSocialInicial: 30,
  ingresos: 0,
  retiros: 0,
  metas: { [mes]: { eduAt: 200, mision: 0, congreso: 0 } },
  anteriorMes: { [mes]: { meta: 100 } },
};

const filas = [
  fila({ factura: "A", base: 100, cuenta: "41600511" }),
  fila({ factura: "B", base: 40, cuenta: "27209001" }),
];

const reglas = {
  minimo: 0.8,
  tasaBajoMinimo: 0,
  tramos: [
    { hasta: 0.9, tasa: 0.05 },
    { hasta: 1, tasa: 0.07 },
    { hasta: null, tasa: 0.09 },
  ],
};

describe("anticipos en producción", () => {
  it("detecta cuentas 27209", () => {
    const p = params();
    assert.equal(esCuentaAnticipo("27209001 Ant. bolos", p), true);
    assert.equal(esCuentaAnticipo("41600511", p), false);
  });

  it("por defecto incluye anticipos en esquema anterior", () => {
    const p = params();
    assert.equal(p.anticipos.politicaAnterior, "incluir");
    assert.equal(p.anticipos.politicaNueva, "incluir");
    const anterior = produccionAnterior(filas, comercial, mes, p);
    assert.equal(anterior.produccion, 140);
    assert.equal(anterior.produccionSinAnticipos, 100);
    assert.ok(anterior.lineas.some((f) => f.factura === "B"));

    const calculo = comisionAnteriorTramos(100, anterior.produccion, reglas, anterior.produccion);
    assert.equal(calculo.cumplimiento, 1.4);
    assert.equal(calculo.tasa, 0.09);
    assert.equal(calculo.comision, 12.6);

    const total = produccionTotalMes(filas, mes, p);
    assert.equal(total.base, 140);
    assert.equal(total.baseConAnticipos, 140);
  });

  it("politicaAnterior=excluir quita anticipos solo del esquema anterior", () => {
    const p = params({ politicaAnterior: "excluir", politicaNueva: "incluir" });
    assert.equal(cuentaFilaAnticipo(filas[1], p, "anterior"), false);
    assert.equal(cuentaFilaAnticipo(filas[1], p, "nueva"), true);

    const anterior = produccionAnterior(filas, comercial, mes, p);
    assert.equal(anterior.produccion, 100);
    assert.equal(anterior.produccionSinAnticipos, 100);
    assert.ok(!anterior.lineas.some((f) => f.factura === "B"));

    const total = produccionTotalMes(filas, mes, p);
    assert.equal(total.base, 100);
    assert.equal(total.baseConAnticipos, 140);

    const edu = ventaEduAtReconocida(filas, mes, p, new Map(), new Map());
    assert.equal(edu, 140);
  });

  it("politicaNueva=excluir quita anticipos solo de Edu/AT", () => {
    const p = params({ politicaAnterior: "incluir", politicaNueva: "excluir" });
    assert.equal(cuentaFilaAnticipo(filas[1], p, "nueva"), false);

    const anterior = produccionAnterior(filas, comercial, mes, p);
    assert.equal(anterior.produccion, 140);

    const edu = ventaEduAtReconocida(filas, mes, p, new Map(), new Map());
    assert.equal(edu, 100);

    const liq = liquidarComercial(comercial, filas, mes, p, new Map(), new Map(), [], []);
    assert.equal(liq.ventas.eduAt, 100);
  });
});
