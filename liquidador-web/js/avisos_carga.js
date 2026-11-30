/**
 * Avisos de riesgo al cargar producción / eventos (Pieza 5.1).
 * Solo avisos: no cambian resultados. Simulación. No es un pago oficial.
 */

function normalizar(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function vacio(valor) {
  return valor === null || valor === undefined || String(valor).trim() === "";
}

function esHoja(fila, marca) {
  return normalizar(fila?.hoja || "").includes(normalizar(marca));
}

function esMisionFila(fila, parametros) {
  const marca = parametros?.hojas?.mision || "mision";
  const g = normalizar(fila?.grupo || "");
  const c = String(fila?.cuenta || "").trim();
  return esHoja(fila, marca) || g.includes("misi") || c.startsWith("41703001") || c.startsWith("41600521");
}

function esBtlFila(fila, parametros) {
  const marca = parametros?.hojas?.btl || "btl";
  const g = normalizar(fila?.grupo || "");
  return esHoja(fila, marca) || g.includes("btl") || String(fila?.cuenta || "").trim().startsWith("41702");
}

function esFacturacionFila(fila, parametros) {
  const marca = parametros?.hojas?.facturacion || "facturacion";
  return esHoja(fila, marca);
}

function estadosCuentan(parametros) {
  return new Set((parametros?.estados?.cuentan || []).map((e) => normalizar(e)));
}

function estadosConocidos(parametros) {
  return new Set((parametros?.estados?.conocidos || []).map((e) => normalizar(e)));
}

function esTodas(parametros, valor) {
  return String(valor || "") === String(parametros?.estados?.anteriorTodas || "");
}

/**
 * Analiza filas de facturación nacional y metadatos de carga.
 * Devuelve { textos: string[], casos: [{ codigo, texto, impacto, quienDecide }] }.
 */
export function analizarAvisosProduccion(filas, mes, parametros, extras = {}) {
  const textos = [];
  const casos = [];
  const lista = filas || [];
  const cuentan = estadosCuentan(parametros);
  const conocidos = estadosConocidos(parametros);

  // Misión NO CANCELADA (cuenta hoy en política nueva vía produccionMisionNueva).
  const misionNoCuentan = lista.filter((fila) => {
    if (!esMisionFila(fila, parametros) || vacio(fila.asesor)) return false;
    const e = normalizar(fila.estado || "");
    if (!e) return false;
    return !cuentan.has(e);
  });
  if (misionNoCuentan.length) {
    const base = misionNoCuentan.reduce((s, f) => s + (Number(f.base) || 0), 0);
    const texto = `Misión con estado distinto de los que cuentan: ${misionNoCuentan.length} línea(s), BASE $ ${Math.round(base).toLocaleString("es-CO")}. Hoy suman en política nueva; definir si deben contar.`;
    textos.push(texto);
    casos.push({
      codigo: "misionNoCanceladaNueva",
      texto,
      impacto: base,
      quienDecide: "Comité / Dirección Comercial",
      accion: "Definir si Misión con estado no cancelado cuenta en la política nueva",
    });
  }

  // BTL en Facturacion y en hoja BTL.
  const btlEnFact = lista.filter((f) => esFacturacionFila(f, parametros) && esBtlFila(f, parametros) && !vacio(f.asesor));
  const btlEnHoja = lista.filter((f) => esHoja(f, parametros?.hojas?.btl || "btl") && !vacio(f.asesor));
  if (btlEnFact.length || btlEnHoja.length) {
    const facturasFact = new Set(btlEnFact.map((f) => String(f.factura || "").trim()).filter(Boolean));
    const facturasHoja = new Set(btlEnHoja.map((f) => String(f.factura || "").trim()).filter(Boolean));
    const doble = [...facturasFact].filter((n) => facturasHoja.has(n));
    const texto = `BTL: ${btlEnFact.length} línea(s) en Facturación y ${btlEnHoja.length} en hoja BTL${doble.length ? `; ${doble.length} factura(s) en ambas (posible doble conteo)` : ""}.`;
    textos.push(texto);
    casos.push({
      codigo: "btlDobleUbicacion",
      texto,
      impacto: null,
      quienDecide: "Financiera",
      accion: "Revisar posible doble conteo de BTL entre hojas",
    });
  }

  // Sin Hoja4.
  if (extras.sinHoja4) {
    const texto = "No se pudo verificar el cuadre con Hoja4 (sin Hoja4 de control).";
    textos.push(texto);
    casos.push({
      codigo: "sinHoja4",
      texto,
      impacto: null,
      quienDecide: "Financiera",
      accion: "Cuadre no verificado",
    });
  }

  // Subtotales sin asesor.
  const subtotales = lista.filter((f) => vacio(f.asesor) && Number(f.base));
  if (subtotales.length) {
    const suma = subtotales.reduce((s, f) => s + (Number(f.base) || 0), 0);
    textos.push(`Filas de subtotal sin asesor: ${subtotales.length} descartadas, suma BASE $ ${Math.round(suma).toLocaleString("es-CO")}.`);
  }
  const asesorTotal = lista.filter((f) => /^(total|totales)$/i.test(String(f.asesor || "").trim()) && Number(f.base));
  if (asesorTotal.length) {
    const texto = `Hay ${asesorTotal.length} fila(s) con asesor tipo «Total»: podrían inflar el total del director si se incluyeran.`;
    textos.push(texto);
    casos.push({
      codigo: "asesorTotal",
      texto,
      impacto: asesorTotal.reduce((s, f) => s + (Number(f.base) || 0), 0),
      quienDecide: "Financiera",
      accion: "Excluir asesor Total del director (corrección propuesta)",
    });
  }

  // Selector «todas».
  if (esTodas(parametros, parametros?.anterior?.facturasEstado) || esTodas(parametros, parametros?.anterior?.misionEstado)) {
    const texto = "Selector de política anterior en «todas»: cambia la producción anterior (supuesto pendiente de validar). La hoja Anuladas debe seguir ignorada por nombre.";
    textos.push(texto);
    casos.push({
      codigo: "anteriorTodas",
      texto,
      impacto: null,
      quienDecide: "Dirección Comercial / Financiera",
      accion: "Confirmar si NO CANCELADA debe contar en el esquema anterior",
    });
  }

  // CANTIDAD en texto (Misión = fuerte).
  let cantTextoMision = 0;
  let cantTextoOtras = 0;
  let fechaPagoTexto = 0;
  lista.forEach((f) => {
    if (typeof f.cantidad === "string" && String(f.cantidad).trim() !== "" && Number.isNaN(Number(String(f.cantidad).replace(",", ".")))) {
      if (esMisionFila(f, parametros)) cantTextoMision += 1;
      else cantTextoOtras += 1;
    }
    if (typeof f.fechaPago === "string" && String(f.fechaPago).trim()) fechaPagoTexto += 1;
  });
  if (cantTextoMision) {
    const texto = `CANTIDAD en texto en Misión: ${cantTextoMision} fila(s). Afecta unidades del esquema anterior.`;
    textos.push(texto);
    casos.push({ codigo: "cantidadTextoMision", texto, impacto: null, quienDecide: "Financiera", accion: "Revisar CANTIDAD de Misión" });
  } else if (cantTextoOtras) {
    textos.push(`CANTIDAD en texto (informativo): ${cantTextoOtras} fila(s) fuera de Misión.`);
  }
  if (fechaPagoTexto) textos.push(`FECHA DE PAGO en texto (informativo): ${fechaPagoTexto} fila(s).`);

  // Estados desconocidos.
  const desconocidos = {};
  lista.forEach((f) => {
    if (vacio(f.asesor) || vacio(f.estado)) return;
    const e = normalizar(f.estado);
    if (!conocidos.has(e)) desconocidos[e] = (desconocidos[e] || 0) + 1;
  });
  Object.entries(desconocidos).forEach(([estado, n]) => {
    const texto = `Estado no listado en estados.conocidos: «${estado}» (${n} fila(s)).`;
    textos.push(texto);
    casos.push({ codigo: "estadoDesconocido", texto, impacto: null, quienDecide: "Financiera", accion: "Revisar estados desconocidos" });
  });

  // Duplicados factura+asesor+cuenta+base.
  const vistos = new Map();
  let dup = 0;
  lista.forEach((f) => {
    if (vacio(f.asesor) || vacio(f.factura)) return;
    const clave = `${normalizar(f.asesor)}|${String(f.factura).trim()}|${String(f.cuenta || "").trim()}|${Number(f.base) || 0}`;
    if (vistos.has(clave)) dup += 1;
    else vistos.set(clave, true);
  });
  if (dup) {
    const texto = `Líneas duplicadas (misma factura + asesor + servicio + base): ${dup}.`;
    textos.push(texto);
    casos.push({ codigo: "duplicados", texto, impacto: null, quienDecide: "Financiera", accion: "Revisar duplicados" });
  }

  // BASE negativa.
  const negativas = lista.filter((f) => !vacio(f.asesor) && Number(f.base) < 0);
  if (negativas.length) {
    const suma = negativas.reduce((s, f) => s + (Number(f.base) || 0), 0);
    textos.push(`BASE negativa: ${negativas.length} fila(s), suma $ ${Math.round(suma).toLocaleString("es-CO")}.`);
  }

  // Fechas fuera del mes.
  if (mes) {
    const fuera = lista.filter((f) => f.fecha instanceof Date && !String(f.fecha.toISOString()).startsWith(mes));
    // fechaEnMes is better but avoid circular heavy import — approximate via ISO month
    const fueraMes = lista.filter((f) => {
      if (!(f.fecha instanceof Date) || Number.isNaN(f.fecha.getTime())) return false;
      const ym = `${f.fecha.getUTCFullYear()}-${String(f.fecha.getUTCMonth() + 1).padStart(2, "0")}`;
      return ym !== mes;
    });
    if (fueraMes.length) textos.push(`Fechas de facturación fuera de ${mes}: ${fueraMes.length} fila(s).`);
  }

  return { textos, casos };
}

/** Avisos del informe de eventos (ingreso negativo, varias hojas producto). */
export function analizarAvisosEventos(filas, mes, parametros, extras = {}) {
  const textos = [];
  const casos = [];
  const lista = (filas || []).filter((f) => {
    if (!mes || vacio(f.mes)) return true;
    return normalizar(f.mes).includes(normalizar(mes.split("-")[1] === "10" ? "octubre" : mes));
  });
  // Simpler: if mes field is text month name, filter loosely; else use all
  const delMes = (filas || []).filter((f) => {
    if (!mes || vacio(f.mes)) return true;
    const m = normalizar(f.mes);
    const nombres = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    const idx = Number(String(mes).split("-")[1]) - 1;
    return m.includes(nombres[idx] || "") || m.includes(String(mes));
  });
  const negativas = delMes.filter((f) => Number(f.ingreso) < 0);
  if (negativas.length) {
    const suma = negativas.reduce((s, f) => s + (Number(f.ingreso) || 0), 0);
    const texto = `PRODUCTOS con INGRESO negativo en el mes: ${negativas.length} fila(s), suma $ ${Math.round(suma).toLocaleString("es-CO")}.`;
    textos.push(texto);
    casos.push({ codigo: "ingresoNegativo", texto, impacto: suma, quienDecide: "Financiera", accion: "Revisar notas crédito / ajustes" });
  }
  if (extras.hojasProducto && extras.hojasProducto.length > 1) {
    const texto = `Más de una hoja candidata «producto»: ${extras.hojasProducto.join(", ")}. Se debe preferir coincidencia exacta PRODUCTOS.`;
    textos.push(texto);
    casos.push({ codigo: "variasHojasProducto", texto, impacto: null, quienDecide: "Financiera", accion: "Confirmar hoja PRODUCTOS" });
  }
  return { textos, casos };
}
