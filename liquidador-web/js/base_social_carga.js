/**
 * Carga de «Asociaciones & Retiros por Asesor»:
 * Base del mes anterior + ingresos/retiros del mes → cierre.
 */

const MESES_NOMBRE = [
  ["enero", 1], ["ene", 1],
  ["febrero", 2], ["feb", 2],
  ["marzo", 3], ["mar", 3],
  ["abril", 4], ["abr", 4],
  ["mayo", 5], ["may", 5],
  ["junio", 6], ["jun", 6],
  ["julio", 7], ["jul", 7],
  ["agosto", 8], ["ago", 8],
  ["septiembre", 9], ["setiembre", 9], ["sep", 9],
  ["octubre", 10], ["oct", 10],
  ["noviembre", 11], ["nov", 11],
  ["diciembre", 12], ["dic", 12],
];

function normalizar(valor) {
  return String(valor ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function clavePersona(valor) {
  return normalizar(valor);
}

/** Número de mes (1–12) desde un encabezado tipo «Base Oct.» o «Retiros Nov.». */
export function numeroMesDesdeTexto(texto) {
  const t = normalizar(texto).replace(/\./g, " ");
  for (const [nombre, numero] of MESES_NOMBRE) {
    if (new RegExp(`(?:^|\\s)${nombre}(?:\\s|$)`).test(t)) return numero;
  }
  const digito = t.match(/(?:^|\s)(1[0-2]|0?[1-9])(?:\s|$)/);
  return digito ? Number(digito[1]) : null;
}

function mesIso(anio, numeroMes) {
  if (!Number.isFinite(anio) || !Number.isFinite(numeroMes) || numeroMes < 1 || numeroMes > 12) return null;
  return `${anio}-${String(numeroMes).padStart(2, "0")}`;
}

function numeroCelda(valor) {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "number" && Number.isFinite(valor)) return valor;
  const t = String(valor).trim().replace(/\s/g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/**
 * Clasifica una fila de encabezados: ASESOR | Base Oct. | Retiros Nov. | Ingreso Noviembre | Base Noviembre
 */
export function interpretarEncabezadosBaseSocial(fila, anio) {
  const celdas = (fila || []).map((c, indice) => ({ indice, texto: String(c ?? "").trim(), norma: normalizar(c) }));
  const mapa = { asesor: -1, baseInicio: -1, retiros: -1, ingresos: -1, cierre: -1 };
  let mesMovimiento = null;
  let mesBase = null;

  for (const celda of celdas) {
    if (!celda.norma) continue;
    if (mapa.asesor < 0 && (celda.norma === "asesor" || celda.norma.startsWith("asesor"))) {
      mapa.asesor = celda.indice;
      continue;
    }
    const mesCol = numeroMesDesdeTexto(celda.texto);
    if (celda.norma.includes("retiro")) {
      mapa.retiros = celda.indice;
      if (mesCol) mesMovimiento = mesCol;
      continue;
    }
    if (celda.norma.includes("ingreso")) {
      mapa.ingresos = celda.indice;
      if (mesCol) mesMovimiento = mesCol;
      continue;
    }
    if (celda.norma.startsWith("base")) {
      if (mesCol && mesMovimiento && mesCol === mesMovimiento) {
        mapa.cierre = celda.indice;
      } else if (mapa.baseInicio < 0) {
        mapa.baseInicio = celda.indice;
        if (mesCol) mesBase = mesCol;
      } else {
        mapa.cierre = celda.indice;
        if (mesCol && !mesMovimiento) mesMovimiento = mesCol;
      }
    }
  }

  if (mesMovimiento == null && mesBase != null) {
    mesMovimiento = mesBase === 12 ? 1 : mesBase + 1;
  }
  if (mesBase == null && mesMovimiento != null) {
    mesBase = mesMovimiento === 1 ? 12 : mesMovimiento - 1;
  }

  const anioMov = Number(anio);
  const anioBase = mesBase === 12 && mesMovimiento === 1 ? anioMov - 1 : anioMov;
  return {
    mapa,
    mesMovimiento: mesIso(anioMov, mesMovimiento),
    mesBase: mesIso(anioBase, mesBase),
    ok: mapa.asesor >= 0 && mapa.baseInicio >= 0 && (mapa.retiros >= 0 || mapa.ingresos >= 0) && Boolean(mesIso(anioMov, mesMovimiento)),
  };
}

function esFilaTotal(asesor) {
  const t = normalizar(asesor);
  return !t || t === "total" || t.startsWith("total ");
}

/**
 * Lee la matriz de una hoja (array de filas) y devuelve movimientos por asesor.
 */
export function leerBaseSocialDesdeMatriz(matriz, anio) {
  const filas = Array.isArray(matriz) ? matriz : [];
  let encabezado = null;
  let meta = null;
  for (let i = 0; i < Math.min(filas.length, 8); i += 1) {
    const prueba = interpretarEncabezadosBaseSocial(filas[i], anio);
    if (prueba.ok) {
      encabezado = i;
      meta = prueba;
      break;
    }
  }
  if (!meta) {
    return { ok: false, error: "No se encontraron columnas ASESOR / Base / Retiros / Ingresos.", filas: [], total: null, mesMovimiento: null, mesBase: null };
  }

  const { mapa, mesMovimiento, mesBase } = meta;
  const out = [];
  let total = null;
  for (let i = encabezado + 1; i < filas.length; i += 1) {
    const fila = filas[i] || [];
    const asesor = String(fila[mapa.asesor] ?? "").trim();
    if (!asesor) {
      // Bloque de exclusiones u otras tablas más abajo.
      if (out.length) break;
      continue;
    }
    const baseInicio = numeroCelda(fila[mapa.baseInicio]);
    const retiros = mapa.retiros >= 0 ? (numeroCelda(fila[mapa.retiros]) ?? 0) : 0;
    const ingresos = mapa.ingresos >= 0 ? (numeroCelda(fila[mapa.ingresos]) ?? 0) : 0;
    const cierre = mapa.cierre >= 0 ? numeroCelda(fila[mapa.cierre]) : null;
    if (esFilaTotal(asesor)) {
      total = { asesor, baseInicio, retiros, ingresos, cierre };
      break;
    }
    if (baseInicio === null && cierre === null) continue;
    out.push({ asesor, baseInicio, retiros, ingresos, cierre });
  }

  return { ok: true, filas: out, total, mesMovimiento, mesBase, error: null };
}

/** Busca en el libro la hoja de base social. */
export function leerBaseSocialDesdeLibro(libro, anio) {
  const nombres = Object.keys(libro || {});
  if (!nombres.length) return { ok: false, error: "El archivo no tiene hojas.", filas: [], total: null, mesMovimiento: null, mesBase: null, hoja: null };

  const preferidas = nombres.filter((n) => {
    const t = normalizar(n);
    return t.includes("base") || t.includes("asesor") || t.includes("asocia") || t.includes("retiro");
  });
  const orden = [...preferidas, ...nombres.filter((n) => !preferidas.includes(n))];
  for (const hoja of orden) {
    const leido = leerBaseSocialDesdeMatriz(libro[hoja], anio);
    if (leido.ok && leido.filas.length) return { ...leido, hoja };
  }
  return { ok: false, error: `No se encontró la tabla de base social. Hojas: ${nombres.join(", ")}.`, filas: [], total: null, mesMovimiento: null, mesBase: null, hoja: null };
}

function comercialCoincide(comercial, asesor) {
  const clave = clavePersona(asesor);
  if (!clave || !comercial) return false;
  const candidatos = [comercial.nombre, comercial.nombreFacturacion, comercial.nombreCorto]
    .map(clavePersona)
    .filter(Boolean);
  if (candidatos.some((c) => c === clave)) return true;
  const token = (s) => String(s || "").split(/\s+/)[0] || "";
  return candidatos.some((c) => token(c) === token(clave) || c.startsWith(`${clave} `) || clave.startsWith(`${c} `));
}

/**
 * Aplica Base Oct. → baseInicio del mes (nov), Retiros/Ingresos del mes.
 * Mutates parametros.comerciales y, si hay Total, director.porMes[mes].cierreBaseSocial.
 */
export function aplicarBaseSocialAsesores(parametros, leido) {
  if (!leido?.ok || !leido.mesMovimiento) {
    return { aplicados: 0, sinMatch: [], mesMovimiento: null, mesBase: null };
  }
  const mes = leido.mesMovimiento;
  const sinMatch = [];
  let aplicados = 0;

  for (const fila of leido.filas) {
    const comercial = (parametros.comerciales || []).find((c) => comercialCoincide(c, fila.asesor));
    if (!comercial) {
      sinMatch.push(fila.asesor);
      continue;
    }
    if (!comercial.baseSocialMes || typeof comercial.baseSocialMes !== "object") comercial.baseSocialMes = {};
    const prev = comercial.baseSocialMes[mes] && typeof comercial.baseSocialMes[mes] === "object"
      ? comercial.baseSocialMes[mes]
      : {};
    comercial.baseSocialMes[mes] = {
      ...prev,
      baseInicio: fila.baseInicio,
      ingresos: fila.ingresos,
      retiros: fila.retiros,
    };
    aplicados += 1;
  }

  if (leido.total && leido.total.cierre !== null && leido.total.cierre !== undefined) {
    if (!parametros.director) parametros.director = {};
    if (!parametros.director.porMes || typeof parametros.director.porMes !== "object") parametros.director.porMes = {};
    const dirPrev = parametros.director.porMes[mes] || {};
    parametros.director.porMes[mes] = {
      ...dirPrev,
      cierreBaseSocial: leido.total.cierre,
    };
  }

  return { aplicados, sinMatch, mesMovimiento: mes, mesBase: leido.mesBase };
}
