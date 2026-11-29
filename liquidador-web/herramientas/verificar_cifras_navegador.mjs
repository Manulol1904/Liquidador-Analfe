/**
 * Verifica al peso las cifras de un mes con los archivos reales, usando la app tal cual (HTML empaquetado en un navegador local).
 * Todo es local: sin red. No imprime nombres ni salarios: solo C1..Cn, totales y OK/DIFERENCIA.
 *
 * Requisitos (una vez):  npm install --no-save puppeteer-core
 * Navegador: Edge o Chrome instalados. Si no los encuentra, defina NAVEGADOR=ruta\al\msedge.exe
 *
 *   node herramientas/verificar_cifras_navegador.mjs [--html ../docs/liquidador.html]
 *
 * Lee privado/cifras_esperadas.json:
 * {
 *   "mes": "2026-10",
 *   "archivos": { "encabezados": "encabezados_comerciales.json", "facturacion": "facturacion.xlsx", "eventos": "eventos.xlsx" },
 *   "totalSinBtl": 0, "director": { "pago": 0, "anterior": 0, "score": 0 },
 *   "mapaComerciales": { "C1": "nombre como aparece en la tabla" },
 *   "comerciales": { "C1": 0 }
 * }
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PRIVADO = path.join(RAIZ, "privado");
const RUTA_ESPERADAS = path.join(PRIVADO, "cifras_esperadas.json");

export async function verificarCifras({ html = path.join(RAIZ, "..", "docs", "liquidador.html"), navegador = process.env.NAVEGADOR } = {}) {
  if (!existsSync(RUTA_ESPERADAS)) return { omitida: "Falta privado/cifras_esperadas.json." };
  let puppeteer;
  try { puppeteer = (await import("puppeteer-core")).default; } catch { return { omitida: "Falta puppeteer-core (npm install --no-save puppeteer-core)." }; }
  const candidatos = [navegador,
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/microsoft-edge",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].filter(Boolean);
  const ejecutable = candidatos.find((ruta) => existsSync(ruta));
  if (!ejecutable) return { omitida: "No se encontró Edge ni Chrome (defina NAVEGADOR)." };
  if (!existsSync(html)) return { omitida: `No existe ${html}. Empaquete antes.` };

  const esperado = JSON.parse(readFileSync(RUTA_ESPERADAS, "utf8"));
  const archivo = (clave) => path.resolve(PRIVADO, esperado.archivos?.[clave] || "");
  for (const clave of ["encabezados", "facturacion", "eventos"]) {
    if (!esperado.archivos?.[clave] || !existsSync(archivo(clave))) return { omitida: `Falta el archivo privado de ${clave}.` };
  }
  const url = pathToFileURL(html).href;
  const errores = [];
  const externas = [];
  const navegadorAbierto = await puppeteer.launch({ executablePath: ejecutable, headless: true, args: ["--no-sandbox", "--disable-gpu"] });
  try {
    const p = await navegadorAbierto.newPage();
    p.on("pageerror", (e) => errores.push(e.message));
    p.on("console", (m) => { if (m.type() === "error") errores.push(m.text()); });
    p.on("request", (r) => { const u = r.url(); if (!(u === url || u.startsWith("data:") || u.startsWith("blob:"))) externas.push(u); });
    const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
    await p.goto(url, { waitUntil: "networkidle0" });
    await esperar(800);
    await (await p.$("#archivo-encabezados")).uploadFile(archivo("encabezados")); await esperar(1500);
    await (await p.$("#archivo-facturacion")).uploadFile(archivo("facturacion")); await esperar(3500);
    await (await p.$("#archivo-eventos")).uploadFile(archivo("eventos")); await esperar(6000);
    await p.evaluate((mes) => { const s = document.querySelector("#mes-carga"); s.value = mes; s.dispatchEvent(new Event("change", { bubbles: true })); }, esperado.mes);
    await esperar(2500);
    await p.evaluate(() => document.querySelector('a.riel__paso[data-panel="equipo"]')?.click()); await esperar(1500);
    const equipo = await p.evaluate(() => ({
      texto: document.querySelector("#panel-equipo")?.innerText.replace(/\s+/g, " ") || "",
      filas: [...document.querySelectorAll("#panel-equipo table tbody tr")].map((tr) => [...tr.children].map((td) => td.innerText.replace(/\s+/g, " ").trim())),
    }));
    await p.evaluate(() => document.querySelector('a.riel__paso[data-panel="director"]')?.click()); await esperar(1500);
    const director = await p.evaluate(() => document.querySelector("#panel-director")?.innerText.replace(/\s+/g, " ") || "");

    const pesos = (t) => (t === undefined || t === null ? null : Number(String(t).replace(/[^\d-]/g, "")));
    const resultado = [];
    const comparar = (etiqueta, real, meta) => resultado.push({ etiqueta, real, esperado: meta, ok: real === meta });
    if (esperado.totalSinBtl !== undefined) comparar("Total sin BTL", pesos(equipo.texto.match(/TOTAL A PAGAR \(SIN BTL\) \$ ([\d.]+)/i)?.[1]), esperado.totalSinBtl);
    if (esperado.director?.pago !== undefined) comparar("Director · se paga", pesos(director.match(/SE PAGA \$ ([\d.]+)/i)?.[1]), esperado.director.pago);
    if (esperado.director?.anterior !== undefined) comparar("Director · anterior", pesos(director.match(/Política anterior \$ ([\d.]+)/)?.[1]), esperado.director.anterior);
    if (esperado.director?.score !== undefined) {
      const score = Number((director.match(/Score ([\d,]+) mínimo/)?.[1] || "").replace(",", "."));
      resultado.push({ etiqueta: "Director · score", real: score, esperado: esperado.director.score, ok: Math.abs(score - esperado.director.score) < 0.005 });
    }
    for (const [id, valor] of Object.entries(esperado.comerciales || {})) {
      const nombre = esperado.mapaComerciales?.[id];
      const fila = nombre ? equipo.filas.find((f) => (f[0] || "").includes(nombre)) : null;
      const sePaga = fila ? fila[fila.length - 2] : null; // penúltima columna: «Se paga»
      comparar(id, fila ? pesos(String(sePaga).match(/\$ ?([\d.]+)/)?.[1]) : null, valor);
    }
    return { resultado, errores, externas };
  } finally {
    await navegadorAbierto.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const i = process.argv.indexOf("--html");
  const salida = await verificarCifras(i > 0 ? { html: path.resolve(process.argv[i + 1]) } : {});
  if (salida.omitida) { console.log(`Omitida: ${salida.omitida}`); process.exit(0); }
  salida.resultado.forEach((r) => console.log(`${r.ok ? "OK        " : "DIFERENCIA"} ${r.etiqueta}: ${r.real} (esperado ${r.esperado})`));
  console.log(`Errores de consola: ${salida.errores.length} · Peticiones externas: ${salida.externas.length}`);
  process.exit(salida.resultado.every((r) => r.ok) && !salida.errores.length && !salida.externas.length ? 0 : 1);
}
