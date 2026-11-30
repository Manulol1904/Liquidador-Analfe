import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ_WEB = path.resolve(__dirname, "..");
const RAIZ_JS = path.join(RAIZ_WEB, "js");

const BLOQUEADOS = [
  { etiqueta: "mes hardcodeado", regex: /["'`]20\d\d-\d\d["'`]/g },
  { etiqueta: "literal 0.25", regex: /\b0\.25\b/g },
  { etiqueta: "literal 0.15", regex: /\b0\.15\b/g },
  { etiqueta: "literal 0.8", regex: /\b0\.8\b/g },
  { etiqueta: "literal 1.2", regex: /\b1\.2\b/g },
  { etiqueta: "literal 576", regex: /\b576\b/g },
  { etiqueta: "literal 570", regex: /\b570\b/g },
  { etiqueta: "literal 622", regex: /\b622\b/g },
  { etiqueta: "literal 524", regex: /\b524\b/g },
  { etiqueta: "literal 280000000", regex: /\b280000000\b/g },
  { etiqueta: "literal 49600000", regex: /\b49600000\b/g },
  { etiqueta: "literal 15500000", regex: /\b15500000\b/g },
  { etiqueta: "literal 1000000", regex: /\b1000000\b/g },
  { etiqueta: "literal 0.00966", regex: /\b0\.00966\b/g },
  { etiqueta: "literal 0.004", regex: /\b0\.004\b/g },
  { etiqueta: "literal 0.015", regex: /\b0\.015\b/g },
  { etiqueta: "literal 0.038", regex: /\b0\.038\b/g },
  { etiqueta: "cadena cancelada", regex: /["'`]cancelada["'`]/gi },
  { etiqueta: "literal 0.5236", regex: /\b0\.5236\b/g },
  { etiqueta: "monto $1.000.000 en texto", regex: /\$1\.000\.000/g },
  { etiqueta: "cadena Direccion Comercial", regex: /["'`]Direccion Comercial["'`]/g },
];

// Lista blanca minima y comentada:
// - `js/parametros.js` es la fuente unica permitida para estos valores.
// - `js/calculos.js` conserva dos fallbacks de migracion para configs guardadas viejas
//   mientras el periodo inicial no exista todavia en localStorage.
const LISTA_BLANCA = {
  "calculos.js": [
    /return lista\.length \? lista : \["2026-10", "2026-11", "2026-12"\];/g,
    /mesesPeriodo\(parametros\)\[0\] \|\| "2026-10"/g,
    // Respaldo de migración: si una configuración vieja no trae estados.cuentan, cuenta CANCELADA (comportamiento previo).
    /lista\.map\(texto\) : \[texto\("CANCELADA"\)\]/g,
  ],
};

function archivosJs(dir, base = dir) {
  const salida = [];
  for (const nombre of readdirSync(dir)) {
    const absoluto = path.join(dir, nombre);
    const relativo = path.relative(base, absoluto).replace(/\\/g, "/");
    if (relativo.startsWith("lib/")) continue;
    const stat = statSync(absoluto);
    if (stat.isDirectory()) {
      salida.push(...archivosJs(absoluto, base));
      continue;
    }
    // equipo.js es local/gitignored (datos personales); el empaquetado usa equipo_vacio.js.
    if (nombre === "equipo.js") continue;
    if (nombre.endsWith(".js")) salida.push(absoluto);
  }
  return salida;
}

function quitarComentarios(codigo) {
  return codigo
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "$1");
}

function limpiarListaBlanca(texto, relativo) {
  const reglas = LISTA_BLANCA[relativo] || [];
  return reglas.reduce((salida, regex) => salida.replace(regex, ""), texto);
}

describe("sin hardcode de negocio fuera de parametros", () => {
  it("index.html no trae meses escritos a mano (salen de periodo.meses)", () => {
    const html = readFileSync(path.join(RAIZ_WEB, "index.html"), "utf8").replace(/<!--[\s\S]*?-->/g, "");
    const meses = html.match(/value=["']20\d\d-\d\d["']/g) || [];
    assert.deepEqual(meses, [], `index.html trae meses fijos: ${meses.join(", ")}`);
  });

  it("la prueba detecta un hardcode sembrado (no pasa en vacío)", () => {
    const sembrado = 'const tope = 0.25 * imr; if (estado === "CANCELADA") {}';
    const detectados = BLOQUEADOS.filter((regla) => [...sembrado.matchAll(regla.regex)].length);
    assert.ok(detectados.length >= 2, "Las reglas de BLOQUEADOS no detectan un hardcode evidente.");
  });

  it("no deja meses, tasas ni alias bloqueados fuera de js/parametros.js", () => {
    const hallazgos = [];
    for (const archivo of archivosJs(RAIZ_JS)) {
      const relativo = path.relative(RAIZ_JS, archivo).replace(/\\/g, "/");
      if (relativo === "parametros.js") continue;
      const original = readFileSync(archivo, "utf8");
      const sinComentarios = quitarComentarios(original);
      const contenido = limpiarListaBlanca(sinComentarios, relativo);
      for (const regla of BLOQUEADOS) {
        const matches = [...contenido.matchAll(regla.regex)];
        if (matches.length) hallazgos.push(`${relativo}: ${regla.etiqueta} (${matches.length})`);
      }
    }
    assert.deepEqual(
      hallazgos,
      [],
      `Se encontraron hardcodes de negocio fuera de js/parametros.js: ${hallazgos.join(", ")}`
    );
  });
});
