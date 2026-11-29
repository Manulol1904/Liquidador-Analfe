import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const RAIZ_WEB = path.resolve(__dirname, "..");
const RAIZ_REPO = path.resolve(RAIZ_WEB, "..");
const RUTA_PRIVADA = path.join(RAIZ_WEB, "privado", "encabezados_comerciales.json");
const RUTA_HTML = path.join(RAIZ_REPO, "docs", "liquidador.html");
const EN_CI = process.env.CI === "true" || process.env.CI === "1" || process.argv.includes("--ci");

function formatearPesos(valor) {
  return Math.round(Number(valor)).toLocaleString("es-CO");
}

function normalizarTexto(texto) {
  return String(texto || "").trim();
}

function sospechososDesde(objeto) {
  const valores = new Set();
  const visitar = (nodo) => {
    if (Array.isArray(nodo)) {
      nodo.forEach(visitar);
      return;
    }
    if (!nodo || typeof nodo !== "object") return;
    for (const [clave, valor] of Object.entries(nodo)) {
      if (valor && typeof valor === "object") visitar(valor);
      if (["nombre", "nombreOficial", "nombreCorto", "nombreFacturacion"].includes(clave)) {
        const texto = normalizarTexto(valor);
        if (texto.length >= 5) valores.add(texto);
      }
      if (clave === "documento") {
        const texto = String(valor ?? "").replace(/\D/g, "");
        if (texto.length >= 5) valores.add(texto);
      }
      if (["basico", "oportunidad"].includes(clave) && Number.isFinite(Number(valor))) {
        const numero = Number(valor);
        valores.add(String(Math.round(numero)));
        valores.add(formatearPesos(numero));
      }
    }
  };
  visitar(objeto);
  return [...valores];
}

const OMITIR = new Set([".git", "node_modules", "privado", "lib", "dist", "entregas"]);

function archivosDelDisco(dir, base = dir) {
  const salida = [];
  for (const nombre of readdirSync(dir)) {
    if (OMITIR.has(nombre)) continue;
    const absoluto = path.join(dir, nombre);
    if (statSync(absoluto).isDirectory()) salida.push(...archivosDelDisco(absoluto, base));
    else salida.push(path.relative(base, absoluto));
  }
  return salida;
}

/** Archivos versionados (git ls-files). Sin git (copia o zip), revisa todo el disco salvo privado/, lib/ y node_modules/. */
function archivosVersionados() {
  try {
    const salida = execFileSync("git", ["ls-files", "-z"], { cwd: RAIZ_REPO, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return salida.split("\0").filter(Boolean);
  } catch {
    return archivosDelDisco(RAIZ_REPO);
  }
}

function leerSiTexto(ruta) {
  try {
    return readFileSync(ruta, "utf8");
  } catch {
    return "";
  }
}

/** Los números solo cuentan con bordes no numéricos (un básico de 7 dígitos no debe chocar con una meta de 8). */
function buscarCoincidencias(texto, sospechosos) {
  return sospechosos.filter((valor) => {
    if (!valor) return false;
    if (!/^[\d.]+$/.test(valor)) return texto.includes(valor);
    const escapado = valor.replace(/\./g, "\\.");
    return new RegExp(`(?<![\\d.])${escapado}(?![\\d])`).test(texto);
  });
}

describe("sin datos personales versionados", () => {
  it("no expone nombres, documentos ni salarios del archivo privado", async (t) => {
    if (!existsSync(RUTA_PRIVADA)) {
      if (EN_CI) {
        assert.fail("Falta `liquidador-web/privado/encabezados_comerciales.json`. En CI esta suite necesita datos privados para verificar fugas.");
      }
      t.skip("No existe `liquidador-web/privado/encabezados_comerciales.json` en este computador.");
      return;
    }

    const privados = JSON.parse(readFileSync(RUTA_PRIVADA, "utf8"));
    const sospechosos = sospechososDesde(privados);
    assert.ok(sospechosos.length > 0, "El archivo privado no trajo valores suficientes para la verificación.");

    const hallazgosRepo = [];
    for (const relativo of archivosVersionados()) {
      const absoluto = path.join(RAIZ_REPO, relativo);
      const contenido = leerSiTexto(absoluto);
      if (!contenido) continue;
      const hallados = buscarCoincidencias(contenido, sospechosos);
      if (hallados.length) hallazgosRepo.push(`${relativo} (${hallados.length})`);
    }
    assert.deepEqual(
      hallazgosRepo,
      [],
      `Se encontraron datos personales del archivo privado en archivos versionados: ${hallazgosRepo.join(", ")}`
    );

    if (!existsSync(RUTA_HTML)) {
      if (EN_CI) {
        assert.fail("Falta `docs/liquidador.html`. Empaqueta el HTML antes de correr esta suite en CI.");
      }
      t.skip("No existe `docs/liquidador.html`; se omitió la revisión del HTML empaquetado.");
      return;
    }

    const html = readFileSync(RUTA_HTML, "utf8");
    const hallazgosHtml = buscarCoincidencias(html, sospechosos);
    assert.deepEqual(
      hallazgosHtml,
      [],
      `El HTML empaquetado contiene ${hallazgosHtml.length} dato(s) personal(es) del archivo privado.`
    );
  });
});
