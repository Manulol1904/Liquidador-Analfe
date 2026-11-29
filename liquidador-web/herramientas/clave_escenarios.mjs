#!/usr/bin/env node
/**
 * Genera la sal y el hash PBKDF2-SHA-256 del candado de «Comparación de escenarios».
 *
 *   node herramientas/clave_escenarios.mjs              (pide la clave dos veces, sin mostrarla, e imprime sal + hash)
 *   node herramientas/clave_escenarios.mjs --escribir   (además los guarda en js/clave_escenarios.js)
 *   node herramientas/clave_escenarios.mjs --quitar     (deja el candado sin configurar)
 *
 * La clave NUNCA se guarda ni se pasa como argumento (quedaría en el historial de la consola).
 * También acepta la clave por tubería (una línea), útil para scripts: ... | node herramientas/clave_escenarios.mjs
 * Después de --escribir, vuelve a empaquetar: node herramientas/empaquetar.mjs
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { derivarHash, nuevaSal } from "../js/candado.js";
import { CANDADO_ESCENARIOS } from "../js/clave_escenarios.js";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARCHIVO = path.join(RAIZ, "js", "clave_escenarios.js");
const MINIMO = 10;

function leerOculto(pregunta) {
  return new Promise((resolver) => {
    const entrada = process.stdin;
    process.stdout.write(pregunta);
    entrada.setRawMode(true);
    entrada.resume();
    entrada.setEncoding("utf8");
    let texto = "";
    const alLeer = (trozo) => {
      for (const letra of trozo) {
        if (letra === "\r" || letra === "\n") {
          entrada.setRawMode(false);
          entrada.pause();
          entrada.removeListener("data", alLeer);
          process.stdout.write("\n");
          resolver(texto);
          return;
        }
        if (letra === "\u0003") process.exit(130);
        if (letra === "\u007f" || letra === "\b") texto = texto.slice(0, -1);
        else texto += letra;
      }
    };
    entrada.on("data", alLeer);
  });
}

async function leerTuberia() {
  let texto = "";
  for await (const trozo of process.stdin) texto += trozo;
  return texto.split(/\r?\n/)[0];
}

async function escribir(sal, hash) {
  const original = await readFile(ARCHIVO, "utf8");
  const nuevo = original
    .replace(/sal: "[^"]*"/, `sal: "${sal}"`)
    .replace(/hash: "[^"]*"/, `hash: "${hash}"`);
  if (nuevo === original && (sal || hash)) throw new Error("No se encontró dónde escribir en js/clave_escenarios.js");
  await writeFile(ARCHIVO, nuevo, "utf8");
}

const args = new Set(process.argv.slice(2));
if (args.has("--quitar")) {
  await escribir("", "");
  console.log("Candado sin configurar. La pestaña dirá «no configurado». Vuelve a empaquetar.");
  process.exit(0);
}

let clave;
if (process.stdin.isTTY) {
  clave = await leerOculto("Clave nueva para «Comparación de escenarios»: ");
  const otra = await leerOculto("Repítela: ");
  if (clave !== otra) {
    console.error("Las dos claves no coinciden. No se cambió nada.");
    process.exit(1);
  }
} else {
  clave = await leerTuberia();
}
if (!clave || clave.length < MINIMO) {
  console.error(`La clave debe tener al menos ${MINIMO} caracteres. No se cambió nada.`);
  process.exit(1);
}

const sal = nuevaSal();
const hash = await derivarHash(clave, sal, CANDADO_ESCENARIOS.iteraciones);
console.log(JSON.stringify({ algoritmo: CANDADO_ESCENARIOS.algoritmo, iteraciones: CANDADO_ESCENARIOS.iteraciones, sal, hash }, null, 2));
if (args.has("--escribir")) {
  await escribir(sal, hash);
  console.log("Guardado en js/clave_escenarios.js. Vuelve a empaquetar el HTML.");
} else {
  console.log("Copia sal y hash en js/clave_escenarios.js, o ejecuta de nuevo con --escribir.");
}
