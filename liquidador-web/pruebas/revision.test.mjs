/**
 * Pieza 6 — Estado de revisión y marca en exportes.
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { PARAMETROS_INICIALES } from "../js/parametros.js";
import {
  calcularHuella,
  establecerEstado,
  etiquetaEstado,
  lineasEncabezadoExport,
  marcaBorrador,
  resumenDatosParaHuella,
  revisionDelMes,
  verificarYDegradarSiCambio,
} from "../js/revision.js";

function clonar(o) {
  return JSON.parse(JSON.stringify(o));
}

describe("estado de revisión", () => {
  it("por defecto es borrador sin revisor ni huella", () => {
    const p = clonar(PARAMETROS_INICIALES);
    const rev = revisionDelMes(p, "2026-10");
    assert.equal(rev.estado, "borrador");
    assert.equal(rev.revisor, "");
    assert.equal(rev.huella, null);
    assert.equal(etiquetaEstado(rev.estado, p), "Borrador");
  });

  it("pasar a revisado fija fecha; a aprobado fija huella", () => {
    const p = clonar(PARAMETROS_INICIALES);
    const datos = resumenDatosParaHuella({ filas: [{ base: 100 }], eventos: [], mes: "2026-10" });
    establecerEstado(p, "2026-10", { estado: "revisado", revisor: "Ana", observacion: "ok", resumenDatos: datos });
    const r1 = revisionDelMes(p, "2026-10");
    assert.equal(r1.estado, "revisado");
    assert.equal(r1.revisor, "Ana");
    assert.ok(r1.fecha);
    assert.equal(r1.huella, null);

    establecerEstado(p, "2026-10", { estado: "aprobado", resumenDatos: datos });
    const r2 = revisionDelMes(p, "2026-10");
    assert.equal(r2.estado, "aprobado");
    assert.equal(r2.huella, calcularHuella(p, "2026-10", datos));
  });

  it("cambiar un parámetro tras Aprobado vuelve a Borrador", () => {
    const p = clonar(PARAMETROS_INICIALES);
    const datos = resumenDatosParaHuella({ filas: [{ base: 50 }, { base: 25 }], eventos: [{}], mes: "2026-10" });
    establecerEstado(p, "2026-10", { estado: "aprobado", revisor: "Luis", resumenDatos: datos });
    assert.equal(revisionDelMes(p, "2026-10").estado, "aprobado");

    p.pesos.ventas = Number(p.pesos.ventas) - 1;
    const out = verificarYDegradarSiCambio(p, "2026-10", datos);
    assert.equal(out.degradado, true);
    assert.match(out.motivo, /Borrador/i);
    assert.equal(revisionDelMes(p, "2026-10").estado, "borrador");
    assert.equal(revisionDelMes(p, "2026-10").huella, null);
  });

  it("recargar archivos (resumen distinto) tras Aprobado vuelve a Borrador", () => {
    const p = clonar(PARAMETROS_INICIALES);
    const datosA = resumenDatosParaHuella({ filas: [{ base: 10 }], eventos: [], mes: "2026-10" });
    establecerEstado(p, "2026-10", { estado: "aprobado", revisor: "Luis", resumenDatos: datosA });
    const datosB = resumenDatosParaHuella({ filas: [{ base: 10 }, { base: 99 }], eventos: [], mes: "2026-10" });
    const out = verificarYDegradarSiCambio(p, "2026-10", datosB);
    assert.equal(out.degradado, true);
    assert.equal(revisionDelMes(p, "2026-10").estado, "borrador");
  });

  it("sin cambio de huella no degrada", () => {
    const p = clonar(PARAMETROS_INICIALES);
    const datos = resumenDatosParaHuella({ filas: [{ base: 1 }], eventos: [], mes: "2026-10" });
    establecerEstado(p, "2026-10", { estado: "aprobado", resumenDatos: datos });
    const out = verificarYDegradarSiCambio(p, "2026-10", datos);
    assert.equal(out.degradado, false);
    assert.equal(revisionDelMes(p, "2026-10").estado, "aprobado");
  });
});

describe("marca de revisión en exportes", () => {
  it("borrador incluye marca visible; aprobado no", () => {
    const p = clonar(PARAMETROS_INICIALES);
    const marca = marcaBorrador(p);
    const lineasB = lineasEncabezadoExport(p, "2026-10");
    assert.ok(lineasB.some((l) => l.includes("Simulación")));
    assert.ok(lineasB.some((l) => l.includes(marca)));
    assert.ok(lineasB.some((l) => /Borrador/i.test(l)));

    establecerEstado(p, "2026-10", { estado: "aprobado", revisor: "Manuel" });
    const lineasA = lineasEncabezadoExport(p, "2026-10");
    assert.ok(!lineasA.some((l) => l.includes(marca)));
    assert.ok(lineasA.some((l) => /Aprobado/.test(l) && /Manuel/.test(l)));
  });

  it("individual no incluye el nombre del revisor", () => {
    const p = clonar(PARAMETROS_INICIALES);
    establecerEstado(p, "2026-10", { estado: "revisado", revisor: "NombreConfidencial" });
    const ind = lineasEncabezadoExport(p, "2026-10", { individual: true }).join(" | ");
    assert.ok(!ind.includes("NombreConfidencial"));
    assert.ok(/Revisado/.test(ind));
  });

  it("exportar.js y vista_escenarios usan el encabezado de revisión", () => {
    const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const exportar = readFileSync(path.join(raiz, "js", "exportar.js"), "utf8");
    const escenarios = readFileSync(path.join(raiz, "js", "vista_escenarios.js"), "utf8");
    const control = readFileSync(path.join(raiz, "js", "vista_control.js"), "utf8");
    assert.match(exportar, /lineasEncabezadoExport/);
    assert.match(escenarios, /lineasEncabezadoExport/);
    assert.match(control, /lineasEncabezadoExport|exportarSupuestos|exportarPendientes/);
  });
});
