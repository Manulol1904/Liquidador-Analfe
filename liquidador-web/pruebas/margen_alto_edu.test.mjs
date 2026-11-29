/**
 * Informe de eventos (hoja PRODUCTOS) sintético → margen del evento → factor de reconocimiento Edu/AT (5.4).
 * Archivo: pruebas/EVENTOS_margen_alto_sintetico.xlsx (facturas FV SIN 000x, clientes inventados).
 * Bordes: > 20 % → 100 %; 20 % exacto y 10–20 % → 90 %; < 10 % → 0 %; factura de otro mes no se une → 100 % por defecto.
 * node --test pruebas/margen_alto_edu.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { armarProduccion, indiceSugerido } from "../js/carga.js";
import { calcularMargen, factorMargen, liquidarComercial } from "../js/calculos.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { comercialSintetico } from "./fixtures/equipo_sintetico.mjs";

/** SheetJS empaquetado (UMD); el paquete es "type: module", así que se evalúa con un module/exports propio. */
function cargarXlsx() {
  const modulo = { exports: {} };
  new Function("module", "exports", readFileSync(new URL("../lib/xlsx.full.min.js", import.meta.url), "utf8"))(modulo, modulo.exports);
  return modulo.exports;
}
const XLSX = cargarXlsx();
const P = PARAMETROS_INICIALES;
const MES = P.periodo?.meses?.[0] ?? "2026-10";
const [ANIO, NUM_MES] = MES.split("-").map(Number);

/** Lee la hoja PRODUCTOS con los mismos alias que la app (carga.js · CAMPOS_EVENTOS). */
function leerInforme() {
  const libro = XLSX.read(readFileSync(new URL("./EVENTOS_margen_alto_sintetico.xlsx", import.meta.url)));
  const matriz = XLSX.utils.sheet_to_json(libro.Sheets.PRODUCTOS, { header: 1, defval: null });
  const [encabezados, ...datos] = matriz;
  const usados = new Set();
  const col = (aliases, exacto = false) => {
    const { indice } = indiceSugerido(encabezados, aliases, usados, exacto);
    assert.notEqual(indice, "", `falta columna ${aliases[0]}`);
    usados.add(indice);
    return indice;
  };
  const iEvento = encabezados.findIndex((e) => String(e).trim() === "#");
  usados.add(iEvento);
  const c = { mes: col(["mes"]), factura: col(["factura", "facturas"]), ingreso: col(["ingreso", "ingreso_ejecucion"]), costo: col(["costo", "costo_real"], true) };
  return datos.filter((f) => f[iEvento] !== null).map((f) => ({ mes: f[c.mes], evento: f[iEvento], factura: f[c.factura], ingreso: f[c.ingreso], costo: f[c.costo] }));
}

const { eventos, facturaAEvento } = armarProduccion(leerInforme(), MES);
const margenes = new Map(eventos.map((e) => [e.evento, calcularMargen(e.ingreso, e.costo, P.costos)]));

const comercial = comercialSintetico({ nombre: "Comercial A", nombreFacturacion: "Comercial A" });
function filaEdu(factura, base, grupo = "Educación", cuenta = "41601103 Seminario") {
  return {
    elegida: true, hoja: "Facturacion ", asesor: "Comercial A", grupo, cuenta, base, factura,
    fecha: new Date(Date.UTC(ANIO, NUM_MES - 1, 16, 5)), fechaPago: new Date(Date.UTC(ANIO, NUM_MES - 1, 20, 5)), estado: "CANCELADA",
  };
}
const liquidar = (filas) => liquidarComercial(comercial, filas, MES, P, margenes, facturaAEvento, [], []);

describe("Informe de eventos sintético: margen alto Edu/AT", () => {
  it("une las facturas del mes con su evento y deja fuera la de otro mes", () => {
    for (const n of [1, 2, 3, 4, 5, 6]) assert.equal(facturaAEvento.get(`FV SIN 000${n}`), String(9000 + n));
    assert.equal(facturaAEvento.has("FV SIN 0007"), false);
  });

  it("margen por encima del umbral alto → factor 100 % (reconoce todo lo producido)", () => {
    for (const ev of ["9001", "9002", "9003"]) {
      assert.ok(margenes.get(ev) > P.margen.umbralAlto, `evento ${ev}`);
      assert.equal(factorMargen(margenes.get(ev), P.margen), P.margen.factorAlto);
    }
    const r = liquidar([filaEdu("FV SIN 0001", 4_000_000), filaEdu("FV SIN 0002", 2_500_000, "Asistencia Técnica", "41707024 Asesorias"), filaEdu("FV SIN 0003", 3_000_000)]);
    assert.equal(r.eduAt.factorReconocimiento, 1);
    assert.equal(r.eduAt.ventaReconocida, 9_500_000);
    assert.equal(r.ventas.eduAt, 9_500_000);
  });

  it("bordes: 20 % exacto y 10–20 % → 90 %; menor a 10 % → 0 %", () => {
    assert.equal(margenes.get("9004"), P.margen.umbralAlto);
    assert.equal(factorMargen(margenes.get("9004"), P.margen), P.margen.factorMedio);
    assert.equal(factorMargen(margenes.get("9005"), P.margen), P.margen.factorMedio);
    assert.equal(factorMargen(margenes.get("9006"), P.margen), P.margen.factorBajo);
    const r = liquidar([filaEdu("FV SIN 0004", 2_008_000), filaEdu("FV SIN 0005", 1_500_000), filaEdu("FV SIN 0006", 1_000_000)]);
    assert.equal(Math.round(r.eduAt.ventaReconocida), Math.round((2_008_000 + 1_500_000) * P.margen.factorMedio));
  });

  it("con margen alto la venta reconocida y el pago no bajan frente al mismo recaudo con margen medio", () => {
    const alto = liquidar([filaEdu("FV SIN 0001", 2_008_000)]);
    const medio = liquidar([filaEdu("FV SIN 0004", 2_008_000)]);
    assert.ok(alto.eduAt.ventaReconocida > medio.eduAt.ventaReconocida);
    assert.ok(alto.puntos.ventas > medio.puntos.ventas);
    assert.ok(alto.score > medio.score);
  });

  it("factura sin evento del mes → 100 % por defecto", () => {
    const r = liquidar([filaEdu("FV SIN 0007", 1_000_000)]);
    assert.equal(r.eduAt.ventaReconocida, 1_000_000);
  });
});
