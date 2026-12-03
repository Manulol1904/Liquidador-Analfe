/**
 * BTL Bolos: venta Excel por asesor, meta fija 5M, Encuentros Deportivos = Bolos.
 * node --test pruebas/btl_bolos_54.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  esBtlBolos,
  produccionBtlBolos,
  metaBtlBolosDelMes,
  liquidarComercial,
  produccionAnterior,
  produccionTotalMes,
  metodosDirector,
} from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { comercialSintetico } from "./fixtures/equipo_sintetico.mjs";

const MES = "2026-10";
const fecha = (dia) => new Date(Date.UTC(2026, 9, dia, 5, 0, 0));
const ESTADO = PARAMETROS_INICIALES.estados.cuentan[0];

function comercialBog(nombre, extras = {}) {
  return comercialSintetico({
    nombre,
    nombreFacturacion: nombre,
    metas: {
      [MES]: { eduAt: 39_000_000, mision: 49_600_000, congreso: 0 },
      "2026-11": { eduAt: null, mision: 0, congreso: null },
      "2026-12": { eduAt: null, mision: 0, congreso: null },
    },
    ...extras,
  });
}

/** Parámetros sin mapa (pruebas de marca legacy btlBolos). */
function paramsSinAsignacion() {
  const p = structuredClone(PARAMETROS_INICIALES);
  p.btlBolos.asignacionCuenta = [];
  return p;
}

describe("BTL Bolos en 5.4 y anterior", () => {
  it("detecta cuenta Bolos y meta 5M", () => {
    assert.equal(esBtlBolos({ grupo: "BTL", cuenta: "27209528 Ant. Eventos Deportivos Bolos" }, PARAMETROS_INICIALES), true);
    assert.equal(PARAMETROS_INICIALES.btlBolos.meta, 5_000_000);
  });

  it("meta solo con marca btlBolos (Leidy sin marca = 0)", () => {
    const p = paramsSinAsignacion();
    assert.equal(metaBtlBolosDelMes({ nombre: "A", btlBolos: true }, MES, p), 5_000_000);
    assert.equal(metaBtlBolosDelMes({ nombre: "Leidy", btlBolos: false }, MES, p), 0);
  });

  it("venta desde Excel; meta fija aunque venta 0", () => {
    const p = paramsSinAsignacion();
    const comercial = comercialBog("NombreBog", { btlBolos: true });
    const r0 = liquidarComercial(comercial, [], MES, p, new Map(), new Map(), [], []);
    assert.equal(r0.ventas.btlBolos, 0);
    assert.equal(r0.metas.btlBolos, 5_000_000);

    const filas = [{
      elegida: true, hoja: "Facturacion ", asesor: "NombreBog", grupo: "BTL",
      cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 3_200_000,
      fecha: fecha(15), estado: ESTADO, factura: "B1",
    }];
    const r = liquidarComercial(comercial, filas, MES, p, new Map(), new Map(), [], []);
    assert.equal(r.ventas.btlBolos, 3_200_000);
    assert.equal(r.metas.btlBolos, 5_000_000);
  });

  it("director 5.4: meta Bolos fija 15M", () => {
    const p = paramsSinAsignacion();
    assert.equal(p.btlBolos.metaDirector, 15_000_000);
    const t = liquidarComercial(comercialBog("T", { btlBolos: true }), [], MES, p, new Map(), new Map(), [], []);
    const h = liquidarComercial(comercialBog("H", { btlBolos: true }), [], MES, p, new Map(), new Map(), [], []);
    const dir = metodosDirector([t, h], p, MES, {});
    assert.equal(dir.metasEquipo.btlBolos, 15_000_000);
    assert.ok((dir.detalleVentas || []).some((d) => d.producto === "btlBolos"));
  });

  it("Tatiana y Hernando: cada uno suma sus Bolos en producción del esquema anterior", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    const tatiana = comercialBog("Tatiana", { btlBolos: true, btlBolosAnterior: true });
    const hernando = comercialBog("Hernando", { btlBolos: true, btlBolosAnterior: true });
    const filasT = [
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana", grupo: "Educación", cuenta: "41601103", base: 10_000_000, fecha: fecha(10), estado: ESTADO, factura: "E1" },
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana", grupo: "BTL", cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 4_500_000, fecha: fecha(12), estado: ESTADO, factura: "BOLOS" },
    ];
    const filasH = [
      { elegida: true, hoja: "Facturacion ", asesor: "Hernando", grupo: "Educación", cuenta: "41601103", base: 10_000_000, fecha: fecha(10), estado: ESTADO, factura: "E2" },
      { elegida: true, hoja: "Facturacion ", asesor: "Hernando", grupo: "BTL", cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 4_500_000, fecha: fecha(12), estado: ESTADO, factura: "BOLOS-H" },
    ];
    const antT = produccionAnterior(filasT, tatiana, MES, p);
    const antH = produccionAnterior(filasH, hernando, MES, p);
    assert.equal(antT.produccionBase, 14_500_000);
    assert.ok(antT.lineas.some((f) => f.factura === "BOLOS"));
    assert.equal(antH.produccionBase, 14_500_000);
    assert.ok(antH.lineas.some((f) => f.factura === "BOLOS-H"));
  });

  it("director: Bolos suman al total de producción esquema anterior", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    const filas = [
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana", grupo: "Educación", cuenta: "41601103", base: 10_000_000, fecha: fecha(10), estado: ESTADO, factura: "E1" },
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana", grupo: "BTL", cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 4_500_000, fecha: fecha(12), estado: ESTADO, factura: "BOLOS" },
      { elegida: true, hoja: "Facturacion ", asesor: "Hernando", grupo: "BTL", cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 2_000_000, fecha: fecha(12), estado: ESTADO, factura: "BOLOS-H" },
      { elegida: true, hoja: "Facturacion ", asesor: "Otro", grupo: "BTL", cuenta: "41702003 Eventos Fiestas", base: 3_000_000, fecha: fecha(12), estado: ESTADO, factura: "BTL-X" },
    ];
    const total = produccionTotalMes(filas, MES, p);
    assert.equal(total.base, 10_000_000 + 4_500_000 + 2_000_000);
    assert.ok(total.lineas.some((f) => f.factura === "BOLOS"));
    assert.ok(total.lineas.some((f) => f.factura === "BOLOS-H"));
    assert.equal(total.lineas.some((f) => f.factura === "BTL-X"), false);
  });

  it("sin mapa: Hernando recibe Encuentros en 5.4 (meta 5M) y en producción anterior", () => {
    const p = paramsSinAsignacion();
    assert.deepEqual(PARAMETROS_INICIALES.btlBolos.asignacionCuenta, []);

    const hernando = comercialBog("Hernando Rozo", {
      nombreFacturacion: "Hernando Rozo",
      btlBolos: true,
      btlBolosAnterior: true,
    });
    const tatiana = comercialBog("Tatiana Acuña", {
      nombreFacturacion: "Tatiana Acuña",
      btlBolos: true,
      btlBolosAnterior: true,
    });

    const filas = [
      { elegida: true, hoja: "Facturacion ", asesor: "Hernando Rozo", grupo: "Educación", cuenta: "41601103", base: 8_000_000, fecha: fecha(10), estado: ESTADO, factura: "E-H" },
      {
        elegida: true, hoja: "Facturacion ", asesor: "Hernando Rozo", grupo: "BTL",
        subgrupo: "Encuentros Deportivos", cuenta: "41702006 Even",
        base: 2_500_000, fecha: fecha(12), estado: ESTADO, factura: "ENC-H",
      },
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana Acuña", grupo: "Educación", cuenta: "41601103", base: 9_000_000, fecha: fecha(11), estado: ESTADO, factura: "E-T" },
    ];

    assert.equal(metaBtlBolosDelMes(hernando, MES, p), 5_000_000);
    assert.equal(metaBtlBolosDelMes(tatiana, MES, p), 5_000_000);

    const prodH = produccionBtlBolos(filas, hernando, MES, p);
    const prodT = produccionBtlBolos(filas, tatiana, MES, p);
    assert.equal(prodH.produccion, 2_500_000);
    assert.ok(prodH.lineas.some((f) => f.factura === "ENC-H"));
    assert.equal(prodT.produccion, 0);

    const liqH = liquidarComercial(hernando, filas, MES, p, new Map(), new Map(), [], []);
    assert.equal(liqH.metas.btlBolos, 5_000_000);
    assert.equal(liqH.ventas.btlBolos, 2_500_000);

    const antH = produccionAnterior(filas, hernando, MES, p);
    assert.equal(antH.produccionBase, 8_000_000 + 2_500_000);
    assert.ok(antH.lineas.some((f) => f.factura === "ENC-H"));
  });

  it("Hernando sin marcas: Encuentros del Excel suman en anterior y activan meta 5M", () => {
    const p = paramsSinAsignacion();
    const hernando = comercialBog("Hernando Rozo", {
      nombreFacturacion: "Hernando Rozo",
      btlBolos: false,
      btlBolosAnterior: false,
    });
    const filas = [
      { elegida: true, hoja: "Facturacion ", asesor: "Hernando Rozo", grupo: "Educación", cuenta: "41601103", base: 38_973_810, fecha: fecha(10), estado: ESTADO, factura: "E1" },
      {
        elegida: true, hoja: "Facturacion ", asesor: "Hernando Rozo", grupo: "BTL",
        subgrupo: "Encuentros Deportivos", cuenta: "41702006 Eventos Deportivos Bolos",
        base: 5_250_000, fecha: fecha(19), estado: ESTADO, factura: "FV FEC 15375",
      },
      {
        elegida: true, hoja: "Facturacion ", asesor: "Hernando Rozo", grupo: "BTL",
        subgrupo: "Encuentros Deportivos", cuenta: "41702006 Eventos Deportivos Bolos",
        base: 2_100_000, fecha: fecha(19), estado: ESTADO, factura: "FV FEC 15376",
      },
      {
        elegida: true, hoja: "Facturacion ", asesor: "Hernando Rozo", grupo: "BTL",
        subgrupo: "Encuentros Deportivos", cuenta: "41702006 Eventos Deportivos Bolos",
        base: 1_050_000, fecha: fecha(19), estado: ESTADO, factura: "FV FEC 15377",
      },
    ];
    const ant = produccionAnterior(filas, hernando, MES, p);
    assert.equal(ant.produccionBase, 38_973_810 + 8_400_000);
    assert.equal(ant.lineas.filter((f) => String(f.factura).includes("1537")).length, 3);
    const liq = liquidarComercial(hernando, filas, MES, p, new Map(), new Map(), [], []);
    assert.equal(liq.anteriorTramos.produccionBase, 38_973_810 + 8_400_000);
    assert.equal(liq.metas.btlBolos, 5_000_000);
    assert.equal(liq.ventas.btlBolos, 8_400_000);
  });

  it("noviembre: Hernando Encuentros Deportivos cuentan con meta 5M (mes vacío)", () => {
    const p = paramsSinAsignacion();
    p.btlBolos.mes = "";
    const mesNov = "2026-11";
    const fechaNov = (dia) => new Date(Date.UTC(2026, 10, dia, 5, 0, 0));
    const hernando = comercialBog("Hernando Rozo", {
      nombreFacturacion: "Hernando Rozo",
      btlBolos: true,
      metas: {
        [MES]: { eduAt: 39_000_000, mision: 49_600_000, congreso: 0 },
        [mesNov]: { eduAt: 39_000_000, mision: 0, congreso: null },
        "2026-12": { eduAt: null, mision: 0, congreso: null },
      },
    });
    const filas = [
      {
        elegida: true, hoja: "Facturacion Nov.", asesor: "Hernando Rozo", grupo: "BTL",
        subgrupo: "Encuentros Deportivos", cuenta: "41702006 Even",
        base: 5_000_000, fecha: fechaNov(6), estado: ESTADO, factura: "ENC-NOV",
      },
    ];
    assert.equal(esBtlBolos(filas[0], p), true);
    assert.equal(metaBtlBolosDelMes(hernando, mesNov, p), 5_000_000);
    const prod = produccionBtlBolos(filas, hernando, mesNov, p);
    assert.equal(prod.produccion, 5_000_000);
    const liq = liquidarComercial(hernando, filas, mesNov, p, new Map(), new Map(), [], []);
    assert.equal(liq.ventas.btlBolos, 5_000_000);
    assert.equal(liq.metas.btlBolos, 5_000_000);
  });

  it("detecta Encuentros Deportivos por subgrupo (como en Excel)", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    assert.equal(esBtlBolos({
      grupo: "BTL",
      subgrupo: "Encuentros Deportivos",
      cuenta: "27209528 Ant. Eventos Deportivos Bolos",
    }, p), true);
    assert.equal(esBtlBolos({
      grupo: "BTL",
      subgrupo: "Encuentros Deportivos",
      cuenta: "",
    }, p), true);
  });

  it("Tatiana: Bolos de hoja BTL (elegida=false) suman en política anterior", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    p.btlBolos.asignacionCuenta = [{ marcas: ["27209528", "encuentros deportivos"], responsable: "Tatiana" }];
    const tatiana = comercialBog("Tatiana Acuña", {
      nombreFacturacion: "Tatiana Acuña",
      nombreCorto: "Tatiana",
      btlBolos: true,
      btlBolosAnterior: true,
    });
    const filas = [
      {
        elegida: false, hoja: "BTL ", asesor: "Tatiana Acuña", grupo: "BTL",
        subgrupo: "Encuentros Deportivos",
        cuenta: "27209528 Ant. Eventos Deportivos Bolos",
        base: 2_100_000, fecha: fecha(12), estado: ESTADO, factura: "BOLOS-1",
      },
      {
        elegida: false, hoja: "BTL ", asesor: "Tatiana Acuña", grupo: "BTL",
        subgrupo: "Encuentros Deportivos",
        cuenta: "27209528 Ant. Eventos Deportivos Bolos",
        base: 1_400_000, fecha: fecha(15), estado: ESTADO, factura: "BOLOS-2",
      },
      {
        elegida: true, hoja: "Facturacion ", asesor: "Tatiana Acuña", grupo: "Educación",
        cuenta: "41601103", base: 5_000_000, fecha: fecha(10), estado: ESTADO, factura: "E1",
      },
    ];
    const ant = produccionAnterior(filas, tatiana, MES, p);
    assert.equal(ant.produccionBase, 5_000_000 + 2_100_000 + 1_400_000);
    assert.ok(ant.lineas.some((f) => f.factura === "BOLOS-1"));
    assert.ok(ant.lineas.some((f) => f.factura === "BOLOS-2"));
    const total = produccionTotalMes(filas, MES, p);
    assert.equal(total.base, 5_000_000 + 2_100_000 + 1_400_000);
  });

  it("Tatiana: Bolos entran a política anterior aunque anticipos estén en excluir", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    p.anticipos.politicaAnterior = "excluir";
    p.btlBolos.asignacionCuenta = [{ marcas: ["27209528"], responsable: "Tatiana" }];
    const tatiana = comercialBog("Tatiana Acuña", {
      nombreFacturacion: "Tatiana Acuña",
      nombreCorto: "Tatiana",
      btlBolos: true,
      btlBolosAnterior: true,
    });
    const filas = [
      { elegida: true, hoja: "Facturacion ", asesor: "Hernando", grupo: "BTL", cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 3_000_000, fecha: fecha(12), estado: ESTADO, factura: "BOLOS-H" },
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana Acuña", grupo: "Educación", cuenta: "41601103", base: 5_000_000, fecha: fecha(10), estado: ESTADO, factura: "E1" },
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana Acuña", grupo: "BTL", cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 1_200_000, fecha: fecha(14), estado: ESTADO, factura: "BOLOS-T" },
    ];
    const ant = produccionAnterior(filas, tatiana, MES, p);
    assert.equal(ant.produccionBase, 5_000_000 + 3_000_000 + 1_200_000);
    assert.ok(ant.lineas.some((f) => f.factura === "BOLOS-H"));
    assert.ok(ant.lineas.some((f) => f.factura === "BOLOS-T"));
  });

  it("no marca como Bolos el Encuentro de Contadores (Educación)", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    assert.equal(esBtlBolos({
      grupo: "Educación",
      subgrupo: "Encuentros",
      cuenta: "41601601 Encuentro de Contadores Inscripción",
      base: 1_299_000,
    }, p), false);
  });

  it("Tatiana: solo sus Bolos 27209528; no arrastra Encuentro de Contadores de otra asesora", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    p.anticipos.politicaAnterior = "excluir";
    const tatiana = comercialBog("Tatiana Acuña", {
      nombreFacturacion: "Tatiana Acuña",
      nombreCorto: "Tatiana",
      btlBolos: true,
      btlBolosAnterior: true,
    });
    const filas = [
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana Acuña", grupo: "Educación", cuenta: "41601103", base: 35_549_090, fecha: fecha(10), estado: ESTADO, factura: "E1" },
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana Acuña", grupo: "BTL", subgrupo: "Encuentros Deportivos", cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 8_400_000, fecha: fecha(20), estado: ESTADO, factura: "BOLOS" },
      { elegida: true, hoja: "Facturacion ", asesor: "Oriette Henriquez", grupo: "Educación", subgrupo: "Encuentros", cuenta: "41601601 Encuentro de Contadores Inscripción", base: 1_299_000, fecha: fecha(15), estado: ESTADO, factura: "ENC-ORI" },
    ];
    const ant = produccionAnterior(filas, tatiana, MES, p);
    assert.equal(ant.produccionBase, 43_949_090);
    assert.equal(ant.lineas.some((f) => f.factura === "ENC-ORI"), false);
  });

  it("Tatiana: Bolos Facturación suman aunque estado sea NO CANCELADA o vacío", () => {
    const p = structuredClone(PARAMETROS_INICIALES);
    p.anticipos.politicaAnterior = "excluir";
    const tatiana = comercialBog("Tatiana Acuña", {
      nombreFacturacion: "Tatiana Acuña",
      nombreCorto: "Tatiana",
      btlBolos: true,
      btlBolosAnterior: true,
    });
    const filas = [
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana Acuña", grupo: "Educación", cuenta: "41601103", base: 35_549_090, fecha: fecha(10), estado: ESTADO, factura: "E1" },
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana Acuña", grupo: "BTL", subgrupo: "BTL", cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 1_050_000, fecha: fecha(20), estado: "NO CANCELADA", factura: "BOLOS-1" },
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana Acuña", grupo: "BTL", subgrupo: "BTL", cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 6_300_000, fecha: fecha(22), estado: "", factura: "BOLOS-2" },
      { elegida: true, hoja: "Facturacion ", asesor: "Tatiana Acuña", grupo: "BTL", subgrupo: "BTL", cuenta: "27209528 Ant. Eventos Deportivos Bolos", base: 1_050_000, fecha: fecha(28), estado: null, factura: "BOLOS-3" },
    ];
    const ant = produccionAnterior(filas, tatiana, MES, p);
    assert.equal(ant.produccionBase, 43_949_090);
    assert.equal(ant.lineas.length, 4);
  });
});

