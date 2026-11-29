/**
 * Cifras reales al peso (privado/). Usa la app real (HTML empaquetado) en Edge/Chrome local con
 * herramientas/verificar_cifras_navegador.mjs. Sin privado/cifras_esperadas.json, sin puppeteer-core
 * o sin navegador, la prueba se omite con el motivo.
 * HTML a probar: docs/liquidador.html (o la ruta en la variable HTML_VERIFICACION).
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { verificarCifras } from "../herramientas/verificar_cifras_navegador.mjs";

describe("cifras reales privadas", () => {
  it("compara al peso cuando existen expectativas y archivos privados", { timeout: 120000 }, async (t) => {
    const opciones = process.env.HTML_VERIFICACION ? { html: path.resolve(process.env.HTML_VERIFICACION) } : {};
    const salida = await verificarCifras(opciones);
    if (salida.omitida) {
      t.skip(salida.omitida);
      return;
    }
    assert.deepEqual(salida.errores, [], "La app mostró errores en la consola.");
    assert.deepEqual(salida.externas, [], "La app hizo peticiones de red.");
    assert.ok(salida.resultado.length > 0, "cifras_esperadas.json no trae ninguna cifra para comparar.");
    const diferencias = salida.resultado.filter((r) => !r.ok).map((r) => `${r.etiqueta}: ${r.real} (esperado ${r.esperado})`);
    assert.deepEqual(diferencias, [], `Cifras distintas: ${diferencias.join("; ")}`);
  });
});
