/**
 * Reemplaza nombres reales por nombres sintéticos en las pruebas (y en los archivos que se pasen).
 * Lee los nombres de privado/encabezados_comerciales.json (no versionado). No imprime ningún valor real:
 * solo cuántos reemplazos hizo por archivo.
 *
 *   node herramientas/anonimizar_pruebas.mjs              → pruebas/*.test.mjs y pruebas/pruebas.html
 *   node herramientas/anonimizar_pruebas.mjs --revisar    → solo cuenta, no escribe
 *   node herramientas/anonimizar_pruebas.mjs ruta1 ruta2  → además esos archivos
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PRIVADO = path.join(RAIZ, "privado", "encabezados_comerciales.json");
const soloRevisar = process.argv.includes("--revisar");
const extras = process.argv.slice(2).filter((a) => !a.startsWith("--"));

if (!existsSync(PRIVADO)) {
  console.error("Falta privado/encabezados_comerciales.json (se necesita para saber qué nombres reemplazar).");
  process.exit(1);
}

const COMUNES = new Set(["comercial", "comerciales", "director", "directora", "direccion", "dirección", "nacional", "regional", "ejecutivo", "ejecutiva",
  "gerente", "coordinador", "coordinadora", "asesor", "asesora", "canal", "marketing", "senior", "junior", "del", "de", "la", "las", "los", "y"]);

const datos = JSON.parse(readFileSync(PRIVADO, "utf8"));
const nombres = new Set();
(function recorrer(nodo) {
  if (Array.isArray(nodo)) return nodo.forEach(recorrer);
  if (!nodo || typeof nodo !== "object") return;
  for (const [clave, valor] of Object.entries(nodo)) {
    if (["nombre", "nombreOficial", "nombreCorto", "nombreFacturacion"].includes(clave) && typeof valor === "string") nombres.add(valor.normalize("NFC"));
    else if (valor && typeof valor === "object") recorrer(valor);
  }
})(datos);

// Palabra real → palabra sintética estable (Nombre01, Nombre02…). Mismo mapeo en mayúsculas y minúsculas.
const palabras = [...new Set([...nombres].flatMap((n) => n.split(/[\s,.]+/)).filter((p) => p.length >= 3 && /^\p{Lu}/u.test(p) && !COMUNES.has(p.toLowerCase())))]
  .sort((a, b) => b.length - a.length);
const mapa = new Map(palabras.map((p, i) => [p, `Nombre${String(i + 1).padStart(2, "0")}`]));
const escapar = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function anonimizar(texto) {
  let salida = texto.normalize("NFC");
  let cuenta = 0;
  for (const [real, sintetico] of mapa) {
    const variantes = [
      // Capitalizada: también dentro de identificadores camelCase (p. ej. comercialNombre).
      [real, sintetico, `(?<!\\p{Lu})${escapar(real)}(?!\\p{Ll})`],
      [real.toUpperCase(), sintetico.toUpperCase(), `(?<!\\p{L})${escapar(real.toUpperCase())}(?!\\p{L})`],
      [real.toLowerCase(), sintetico.toLowerCase(), `(?<!\\p{L})${escapar(real.toLowerCase())}(?!\\p{L})`],
    ];
    for (const [, reemplazo, patron] of variantes) {
      const regex = new RegExp(patron, "gu");
      salida = salida.replace(regex, () => { cuenta += 1; return reemplazo; });
    }
  }
  return { salida, cuenta };
}

const carpeta = path.join(RAIZ, "pruebas");
const archivos = [
  ...readdirSync(carpeta).filter((n) => n.endsWith(".test.mjs") || n === "pruebas.html").map((n) => path.join(carpeta, n)),
  ...extras.map((r) => path.resolve(process.cwd(), r)),
];
let total = 0;
for (const archivo of archivos) {
  const original = readFileSync(archivo, "utf8");
  const { salida, cuenta } = anonimizar(original);
  if (!cuenta) continue;
  total += cuenta;
  console.log(`${path.relative(RAIZ, archivo)}: ${cuenta} reemplazo(s)`);
  if (!soloRevisar) writeFileSync(archivo, salida, "utf8");
}
console.log(soloRevisar ? `Revisión: ${total} reemplazo(s) pendientes.` : `Listo: ${total} reemplazo(s). Corra npm test.`);
