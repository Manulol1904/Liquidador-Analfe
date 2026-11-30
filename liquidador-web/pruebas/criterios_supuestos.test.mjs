/**
 * Pieza 4 — Supuestos y criterios (pestaña Control).
 * node --test pruebas/criterios_supuestos.test.mjs
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  listarCriterios,
  resumenNeutrales,
  eduSinMargenValidado,
  rutasParametrosFaltantes,
  CLAVES_CRITERIOS_OBLIGATORIAS,
} from "../js/criterios.js";
import { PARAMETROS_INICIALES } from "../js/parametros.js";
import { comercialSintetico } from "./fixtures/equipo_sintetico.mjs";

function params() {
  return structuredClone(PARAMETROS_INICIALES);
}

describe("supuestos y criterios", () => {
  it("todas las claves numéricas obligatorias existen en PARAMETROS_INICIALES", () => {
    const faltantes = rutasParametrosFaltantes(PARAMETROS_INICIALES);
    assert.deepEqual(faltantes, [], `Faltan rutas: ${faltantes.join(", ")}`);
    assert.ok(CLAVES_CRITERIOS_OBLIGATORIAS.length >= 20);
  });

  it("cambiar un parámetro cambia el valor mostrado sin tocar código", () => {
    const a = listarCriterios(params(), null, { mostrarEscenarios: false });
    const p = params();
    p.pesos.ventas = 40;
    p.pesos.satisfaccion = 20;
    const b = listarCriterios(p, null, { mostrarEscenarios: false });
    const filaPesosA = a.filas.find((f) => f.clave === "pesos");
    const filaPesosB = b.filas.find((f) => f.clave === "pesos");
    assert.match(filaPesosA.valorVigente, /Ventas 45/);
    assert.match(filaPesosB.valorVigente, /Ventas 40/);
    assert.match(filaPesosB.valorVigente, /satisfacción 20/);
  });

  it("cuenta neutrales y Edu/AT sin margen por persona", () => {
    const liquidacion = {
      resultados: [
        {
          nombre: comercialSintetico().nombre,
          neutrales: { serfiscal: true, satisfaccion: false, innovacion: true },
          baseSocial: { neutral: true },
          detalleFacturas: [
            { productoClave: "eduAt", elegible: true, margenEvento: null, ventaReconocida: 2_000_000 },
            { productoClave: "eduAt", elegible: true, margenEvento: 0.25, ventaReconocida: 900_000 },
          ],
        },
        {
          nombre: "Comercial B",
          neutrales: { serfiscal: false, satisfaccion: true, innovacion: false },
          baseSocial: { neutral: false },
          detalleFacturas: [],
        },
      ],
    };
    const n = resumenNeutrales(liquidacion);
    assert.equal(n.serfiscal, 1);
    assert.equal(n.satisfaccion, 1);
    assert.equal(n.innovacion, 1);
    assert.equal(n.baseSocial, 1);
    assert.equal(n.personas, 2);

    const edu = eduSinMargenValidado(liquidacion);
    assert.equal(edu.total, 2_000_000);
    assert.equal(edu.porPersona.length, 1);
    assert.equal(edu.porPersona[0].monto, 2_000_000);
  });

  it("escenarios ocultos sin clave; visibles con mostrarEscenarios", () => {
    const oculto = listarCriterios(params(), null, { mostrarEscenarios: false });
    const visible = listarCriterios(params(), null, { mostrarEscenarios: true });
    const fO = oculto.filas.find((f) => f.clave === "misionEscenarios");
    const fV = visible.filas.find((f) => f.clave === "misionEscenarios");
    assert.match(fO.valorVigente, /protegidos/i);
    assert.match(fV.valorVigente, /ejecución/i);
    assert.equal(params().escenarios.misionMetaYEjecucion.aplicaMetaDirector, false);
  });

  it("selectores «todas» se marcan como supuesto pendiente", () => {
    const p = params();
    p.anterior.facturasEstado = p.estados.anteriorTodas;
    const lista = listarCriterios(p, null, { mostrarEscenarios: false });
    const fila = lista.filas.find((f) => f.clave === "anteriorEstados");
    assert.equal(fila.pendienteFuerte, true);
    assert.match(fila.fuente, /Supuesto/);
  });

  it("defaults de gerencia están en PARAMETROS_INICIALES (migración vía combinar+asegurar)", () => {
    const p = PARAMETROS_INICIALES;
    assert.ok(p.criterios.margenSinValidar);
    assert.equal(p.escenarios.misionMetaYEjecucion.aplicaMetaDirector, false);
    assert.ok(Array.isArray(p.estados.conocidos));
    assert.equal(p.correccionesPropuestas.misionNuevaSoloCuentan, false);
    assert.ok(p.textosPolitica.etiquetaSimulacion);
    assert.ok(p.control.supuestosPendientes.margenSinValidar);
    assert.equal(p.control.supuestosPendientes.regla100BaseSocial.variante, "ninguna");
  });
});

