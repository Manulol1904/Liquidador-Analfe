/**
 * Pestaña Control › Supuestos y criterios.
 * Arma filas desde parámetros vivos + liquidación. No cambia cálculos.
 * Simulación. No es un pago oficial.
 */

import { estaDesbloqueado } from "./candado.js";

/** Claves numéricas / de negocio que deben aparecer en la tabla de supuestos. */
export const CLAVES_CRITERIOS_OBLIGATORIAS = [
  "pesos.ventas",
  "pesos.baseSocial",
  "pesos.serfiscal",
  "pesos.innovacion",
  "pesos.satisfaccion",
  "curva.minimo",
  "curva.tope",
  "topeIndicador",
  "topeCongreso",
  "topeProducto",
  "margen.umbralBajo",
  "margen.umbralAlto",
  "margen.factorBajo",
  "margen.factorMedio",
  "margen.factorAlto",
  "mision.valorFacturaAnterior",
  "mision.factorPoliticaNueva",
  "anterior.tasaBtl",
  "anterior.btlEntraTransicion",
  "anterior.facturasEstado",
  "anterior.misionEstado",
  "director.regla100BaseSocial",
];

function metaDe(parametros, clave) {
  return parametros?.criterios?.[clave] || { fuente: "supuesto", numeral: "", validado: false, quienValida: "" };
}

function filaCon(parametros, clave, criterio, valorVigente, campos = {}) {
  const m = metaDe(parametros, clave);
  const fuente = m.fuente === "politica" ? "Política" : "Supuesto (pendiente de validar)";
  const numeral = String(m.numeral || "").trim();
  return {
    clave,
    criterio,
    valorVigente,
    fuente,
    numeral: numeral || (m.fuente === "politica" ? "Numeral por confirmar" : "—"),
    numeralVacio: !numeral,
    quienValida: m.quienValida || "—",
    validado: m.validado === true,
    estado: m.validado === true ? "Validado" : "Pendiente",
    ...campos,
  };
}

function pct(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "—";
  return `${(Number(valor) * 100).toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`;
}

function pesos(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "—";
  return `$ ${Math.round(Number(valor)).toLocaleString("es-CO")}`;
}

function esTodas(parametros, valor) {
  return String(valor || "") === String(parametros?.estados?.anteriorTodas || "");
}

/** Cuenta neutrales por indicador en la liquidación del mes. */
export function resumenNeutrales(liquidacion) {
  const resultados = liquidacion?.resultados || [];
  const conteo = { serfiscal: 0, satisfaccion: 0, innovacion: 0, baseSocial: 0 };
  resultados.forEach((item) => {
    if (item?.neutrales?.serfiscal) conteo.serfiscal += 1;
    if (item?.neutrales?.satisfaccion) conteo.satisfaccion += 1;
    if (item?.neutrales?.innovacion) conteo.innovacion += 1;
    if (item?.baseSocial?.neutral) conteo.baseSocial += 1;
  });
  return { ...conteo, personas: resultados.length };
}

/** Edu/AT reconocido sin margen de evento validado (por persona y total). */
export function eduSinMargenValidado(liquidacion) {
  const porPersona = [];
  let total = 0;
  (liquidacion?.resultados || []).forEach((item) => {
    const lineas = (item.detalleFacturas || []).filter(
      (f) => f.productoClave === "eduAt" && f.elegible && f.margenEvento === null
    );
    const monto = lineas.reduce((suma, f) => suma + (Number(f.ventaReconocida) || 0), 0);
    if (monto > 0) porPersona.push({ nombre: item.nombre, monto, facturas: lineas.length });
    total += monto;
  });
  return { porPersona, total };
}

/**
 * Lista de criterios/supuestos para la pestaña Control.
 * opciones.mostrarEscenarios: si false, oculta factores de escenarios (candado).
 */
export function listarCriterios(parametros, liquidacion = null, opciones = {}) {
  const mostrarEscenarios = opciones.mostrarEscenarios ?? estaDesbloqueado();
  const neutrales = resumenNeutrales(liquidacion);
  const sinMargen = eduSinMargenValidado(liquidacion);
  const p = parametros;
  const etiqueta = p.textosPolitica?.etiquetaSimulacion || "Simulación. No es un pago oficial.";
  const filas = [];

  filas.push(filaCon(p, "neutralesSerfiscal", "Puntaje neutral SERFISCAL (sin dato → peso completo)",
    `${p.pesos.serfiscal} pts · ${neutrales.serfiscal} de ${neutrales.personas || 0} persona(s) en el mes`));
  filas.push(filaCon(p, "neutralesSatisfaccion", "Puntaje neutral satisfacción (sin dato → peso completo)",
    `${p.pesos.satisfaccion} pts · ${neutrales.satisfaccion} de ${neutrales.personas || 0} persona(s) en el mes`));
  filas.push(filaCon(p, "neutralesInnovacion", "Puntaje neutral innovación (sin ofertas ni primeras ventas → peso completo)",
    `${p.pesos.innovacion} pts · ${neutrales.innovacion} de ${neutrales.personas || 0} persona(s) en el mes`));
  filas.push(filaCon(p, "neutralesBaseSocial", "Puntaje neutral base social (primer mes sin base inicial)",
    `${p.pesos.baseSocial} pts · ${neutrales.baseSocial} de ${neutrales.personas || 0} persona(s) en el mes`));

  const factorDefecto = p.margen?.factorPorDefecto;
  const textoDefecto = factorDefecto === null || factorDefecto === undefined
    ? "null → reconoce 100 % de la BASE"
    : pct(factorDefecto);
  filas.push(filaCon(p, "margenSinValidar", "Ventas Edu/AT sin margen de evento validado",
    `Factor por defecto: ${textoDefecto} · reconocido sin margen: ${pesos(sinMargen.total)} (${sinMargen.porPersona.length} persona(s))`,
    { pendienteFuerte: true }));

  filas.push(filaCon(p, "factorMargen", "Factor de margen Edu/AT (umbrales)",
    `<${pct(p.margen.umbralBajo)} → ${pct(p.margen.factorBajo)}; ${pct(p.margen.umbralBajo)}–${pct(p.margen.umbralAlto)} → ${pct(p.margen.factorMedio)}; >${pct(p.margen.umbralAlto)} → ${pct(p.margen.factorAlto)}`));

  const anclas = (p.curva?.anclas || []).map((a) => `${a.puntaje}→${pct(a.factor)}`).join("; ");
  filas.push(filaCon(p, "curvaPago", "Curva de pago",
    `Mínimo ${p.curva.minimo} pts (factor 0) · tope curva ${pct(p.curva.tope)} · anclas: ${anclas}`));

  filas.push(filaCon(p, "topes", "Topes de cumplimiento",
    `Indicador ${pct(p.topeIndicador)}; Congreso ${pct(p.topeCongreso)}; producto ${pct(p.topeProducto)}`));

  filas.push(filaCon(p, "pesos", "Pesos del score",
    `Ventas ${p.pesos.ventas}; base social ${p.pesos.baseSocial}; SERFISCAL ${p.pesos.serfiscal}; innovación ${p.pesos.innovacion}; satisfacción ${p.pesos.satisfaccion}`));

  filas.push(filaCon(p, "misionOficial", "Misión — liquidación oficial",
    `factorPoliticaNueva ${pct(p.mision.factorPoliticaNueva)}; valor factura anterior ${pesos(p.mision.valorFacturaAnterior)} / unidad`));

  if (mostrarEscenarios) {
    const a = p.escenarios?.misionInternacional || {};
    const b = p.escenarios?.misionMetaYEjecucion || {};
    filas.push(filaCon(p, "misionEscenarios", "Misión — escenarios de comparación (protegidos)",
      `A ejecución ${pct(a.factor)}; B ejecución ${pct(b.factorEjecucion)} + meta ${pct(b.factorMeta)}; meta director: ${b.aplicaMetaDirector ? "sí" : "no (pendiente)"}`,
      { pendienteFuerte: !b.aplicaMetaDirector }));
  } else {
    filas.push(filaCon(p, "misionEscenarios", "Misión — escenarios de comparación",
      "Escenarios protegidos (desbloquear con clave)", { ocultoPorCandado: true }));
  }

  filas.push(filaCon(p, "btlAnterior", "BTL esquema anterior",
    `tasa ${pct(p.anterior.tasaBtl)}; entra a transición: ${p.anterior.btlEntraTransicion ? "sí" : "no"}; fuera de producción anterior`,
    { pendienteFuerte: true }));

  filas.push(filaCon(p, "estadosCuentan", "Estados que cuentan (política nueva / recaudo)",
    `Cuentan: ${(p.estados?.cuentan || []).join(", ") || "—"}; conocidos: ${(p.estados?.conocidos || []).join(", ") || "—"}`));

  const facturasTodas = esTodas(p, p.anterior?.facturasEstado);
  const misionTodas = esTodas(p, p.anterior?.misionEstado);
  filas.push(filaCon(p, "anteriorEstados", "Selectores de estado — política anterior",
    `Facturas: ${p.anterior?.facturasEstado}; Misión: ${p.anterior?.misionEstado}${facturasTodas || misionTodas ? " · estado no cancelado puede contar (supuesto)" : ""}`,
    { pendienteFuerte: facturasTodas || misionTodas }));

  filas.push(filaCon(p, "fechaManda", "Fecha que manda para el mes",
    "Fecha de facturación (no la de pago)"));

  const t = p.textosPolitica?.transicion || {};
  filas.push(filaCon(p, "transicion", "Transición: periodo y regla del mayor",
    `${p.periodo?.transicionDesde || p.transicion?.desde} → ${p.periodo?.transicionHasta || p.transicion?.hasta}; ${t.texto || "se paga el mayor"}`));

  filas.push(filaCon(p, "regla100Director", "Regla del 100 % en base social",
    `director.regla100BaseSocial = ${p.director?.regla100BaseSocial === true ? "activa" : "inactiva"}; no figura en un numeral de la política`,
    { pendienteFuerte: true }));

  filas.push(filaCon(p, "hojasIgnoradas", "Hojas ignoradas en carga",
    (p.carga?.hojasIgnoradas || []).join(", ") || "—"));

  return { etiqueta, filas, neutrales, sinMargen, clavesValor: CLAVES_CRITERIOS_OBLIGATORIAS };
}

/** Comprueba que cada clave obligatoria exista como ruta resoluble en parámetros. Devuelve las faltantes. */
export function rutasParametrosFaltantes(parametros, claves = CLAVES_CRITERIOS_OBLIGATORIAS) {
  return claves.filter((ruta) => {
    const partes = ruta.split(".");
    let actual = parametros;
    for (const parte of partes) {
      if (actual == null || typeof actual !== "object" || !(parte in actual)) return true;
      actual = actual[parte];
    }
    return false;
  });
}
