/**
 * Candado de sesión para la pestaña «Comparación de escenarios».
 * Verifica la clave contra un hash PBKDF2-SHA-256 (Web Crypto, sin internet).
 * El desbloqueo vive solo en memoria: al recargar o cerrar la pestaña vuelve a pedir la clave.
 * Es un candado de interfaz para mantener la comparación fuera de la vista casual; no cifra datos.
 */
import { CANDADO_ESCENARIOS } from "./clave_escenarios.js";

let desbloqueado = false;

function subtle() {
  const cripto = globalThis.crypto;
  if (!cripto?.subtle) throw new Error("Este navegador no tiene Web Crypto.");
  return cripto.subtle;
}

function aBase64(bytes) {
  let binario = "";
  new Uint8Array(bytes).forEach((byte) => { binario += String.fromCharCode(byte); });
  return btoa(binario);
}

function deBase64(texto) {
  const binario = atob(String(texto || ""));
  return Uint8Array.from(binario, (letra) => letra.charCodeAt(0));
}

/** Sal aleatoria en base64. */
export function nuevaSal(bytes = 16) {
  const sal = new Uint8Array(bytes);
  globalThis.crypto.getRandomValues(sal);
  return aBase64(sal);
}

/** Deriva el hash (base64) de una clave con PBKDF2-SHA-256. */
export async function derivarHash(clave, salBase64, iteraciones) {
  const material = await subtle().importKey("raw", new TextEncoder().encode(String(clave)), "PBKDF2", false, ["deriveBits"]);
  const bits = await subtle().deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: deBase64(salBase64), iterations: Number(iteraciones) }, material, 256);
  return aBase64(bits);
}

/** ¿Hay sal, hash e iteraciones válidas? */
export function candadoConfigurado(config = CANDADO_ESCENARIOS) {
  return Boolean(config && config.sal && config.hash && Number(config.iteraciones) > 0);
}

function igualesTiempoFijo(a, b) {
  const x = String(a);
  const y = String(b);
  let diferencia = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) diferencia |= (x.charCodeAt(i) || 0) ^ (y.charCodeAt(i) || 0);
  return diferencia === 0;
}

/** true si la clave corresponde al hash configurado. Sin configuración, siempre false. */
export async function verificarClave(clave, config = CANDADO_ESCENARIOS) {
  if (!candadoConfigurado(config) || !clave) return false;
  const hash = await derivarHash(clave, config.sal, config.iteraciones);
  return igualesTiempoFijo(hash, config.hash);
}

/** Intenta abrir la sesión. Devuelve true si la clave es correcta. */
export async function desbloquear(clave, config = CANDADO_ESCENARIOS) {
  desbloqueado = await verificarClave(clave, config);
  return desbloqueado;
}

export function estaDesbloqueado() {
  return desbloqueado;
}

export function bloquear() {
  desbloqueado = false;
}
