/**
 * Reporte CV · formato definitivo (3 páginas landscape 16:9).
 * Portada + indicadores política nueva + comparativo transición.
 * Simulación. No es un pago oficial.
 */
import { LOGO_ANALFE_DATA_URI } from "./logo_analfe.js";
import { escaparHtml, nombreVisible } from "./utilidades.js";
import { obtenerParametros } from "./parametros.js";
import { encabezadoDe, encabezadoDirector } from "./encabezados.js";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function mesPartes(mes) {
  const [anio, mm] = String(mes || "").split("-");
  const idx = Number(mm) - 1;
  const nombre = MESES[idx] || mes || "";
  return { anio: anio || "", nombre, titulo: `${nombre} ${anio || ""}`.trim(), mayus: `${String(nombre).toUpperCase()} ${anio || ""}`.trim() };
}

function dinero(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "Pendiente";
  return `$ ${Math.round(Number(valor)).toLocaleString("es-CO")}`;
}

function dineroFirmado(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "Pendiente";
  const n = Math.round(Number(valor));
  const abs = Math.abs(n).toLocaleString("es-CO");
  return n < 0 ? `− $ ${abs}` : `$ ${abs}`;
}

function pct(valor, digitos = 2) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "Pendiente";
  return `${(Number(valor) * 100).toLocaleString("es-CO", { minimumFractionDigits: digitos, maximumFractionDigits: digitos })} %`;
}

function num(valor, digitos = 2) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "Pendiente";
  return Number(valor).toLocaleString("es-CO", { minimumFractionDigits: digitos, maximumFractionDigits: digitos });
}

function entero(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "Pendiente";
  return Math.round(Number(valor)).toLocaleString("es-CO");
}

/** Nombre de archivo al guardar el PDF desde el navegador. */
export function nombreArchivoReporte(nombre, mes) {
  const limpio = String(nombre || "Comercial")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
  return `Reporte_CV_Transicion_${limpio || "Comercial"}`;
}

function logoImg(clase = "") {
  // Atributo src con comillas simples: empaquetar.mjs rechaza src="…" que no sea data: en el bundle.
  return "<img class=\"rcv-logo" + (clase ? ` ${clase}` : "") + "\" src='" + LOGO_ANALFE_DATA_URI + "' alt=\"Analfe\">";
}

function piePagina(mesInfo, pagina) {
  return `
    <footer class="rcv-pie">
      ${logoImg("rcv-logo--pie")}
      <span class="rcv-pie__texto">Comité de compensación · Liquidación ${escaparHtml(mesInfo.nombre.toLowerCase())} ${escaparHtml(mesInfo.anio)}</span>
      <span class="rcv-pie__pagina">${pagina}</span>
    </footer>`;
}

function cabeceraCaso({ casoIndex, casoTotal, nombre, cargo }) {
  const caso = casoIndex && casoTotal ? `CASO ${casoIndex} DE ${casoTotal} · ` : "";
  return `<p class="rcv-caso">${escaparHtml(caso)}${escaparHtml(String(nombre || "").toUpperCase())}${cargo ? ` · ${escaparHtml(String(cargo).toUpperCase())}` : ""}</p>`;
}

function filaKV(etiqueta, valor, { fuerte = false, clase = "" } = {}) {
  return `<tr class="${fuerte ? "rcv-kv--fuerte" : ""}${clase ? ` ${clase}` : ""}"><th>${escaparHtml(etiqueta)}</th><td>${valor}</td></tr>`;
}

function productosReporte(detalle, ventas, metas, puntosVentas, pesoVentas) {
  const orden = ["eduAt", "mision", "btlBolos", "congreso", "cultural", "pasantia", "patrocinio"];
  const filas = [];
  for (const clave of orden) {
    const dato = (detalle || []).find((d) => d.producto === clave);
    const meta = metas?.[clave];
    const venta = ventas?.[clave];
    if (!dato && !(Number(meta) > 0) && !(Number(venta) > 0)) continue;
    if (clave === "congreso" && !(Number(meta) > 0) && !(Number(venta) > 0)) continue;
    const nombre = nombreVisible(clave);
    if (!dato) {
      filas.push({ nombre, meta, venta, peso: null, cumplimiento: null, elegible: null, puntos: null, tope: false });
      continue;
    }
    filas.push({
      nombre,
      meta: dato.meta,
      venta: dato.venta,
      peso: dato.peso,
      cumplimiento: dato.cumplimiento,
      elegible: dato.elegible,
      puntos: dato.puntos,
      tope: Boolean(dato.excede),
    });
  }
  const totMeta = filas.reduce((s, f) => s + (Number(f.meta) || 0), 0);
  const totVenta = filas.reduce((s, f) => s + (Number(f.venta) || 0), 0);
  const totPeso = filas.reduce((s, f) => s + (Number(f.peso) || 0), 0);
  const elegiblePond = filas.reduce((s, f) => s + (Number(f.peso) || 0) * (Number(f.elegible) || 0), 0);
  const cuerpo = filas.map((f) => `
    <tr>
      <td>${escaparHtml(f.nombre)}</td>
      <td class="rcv-num">${dinero(f.meta)}</td>
      <td class="rcv-num">${dinero(f.venta)}</td>
      <td class="rcv-num">${f.peso == null ? "" : pct(f.peso)}</td>
      <td class="rcv-num">${f.cumplimiento == null ? "" : pct(f.cumplimiento)}</td>
      <td class="rcv-num">${f.elegible == null ? "" : `${pct(f.elegible)}${f.tope ? " (tope)" : ""}`}</td>
      <td class="rcv-num">${f.puntos == null ? "" : num(f.puntos)}</td>
    </tr>`).join("");
  const totalPts = puntosVentas == null ? "Pendiente" : `${num(puntosVentas)} de ${num(pesoVentas, 0)}`;
  return `
    <table class="rcv-tabla rcv-tabla--ventas">
      <thead>
        <tr>
          <th>5.4 · Ventas por producto</th>
          <th>Meta</th><th>Ejecución</th><th>Peso</th><th>Cumplimiento</th><th>Elegible</th><th>Puntos</th>
        </tr>
      </thead>
      <tbody>${cuerpo}
        <tr class="rcv-total">
          <td>Total ventas</td>
          <td class="rcv-num">${dinero(totMeta)}</td>
          <td class="rcv-num">${dinero(totVenta)}</td>
          <td class="rcv-num">${totPeso ? pct(totPeso, 0) : ""}</td>
          <td></td>
          <td class="rcv-num">${filas.length ? pct(elegiblePond) : ""}</td>
          <td class="rcv-num"><strong>${totalPts}</strong></td>
        </tr>
      </tbody>
    </table>`;
}

function tarjetaMini(etiqueta, valor) {
  return `<div class="rcv-mini"><span>${escaparHtml(etiqueta)}</span><strong>${valor}</strong></div>`;
}

function bloqueIndicador(titulo, filas, pieEtiqueta, pieValor) {
  return `
    <section class="rcv-ind">
      <table class="rcv-tabla rcv-tabla--ind">
        <thead><tr><th colspan="2">${escaparHtml(titulo)}</th></tr>
        <tr class="rcv-subhead"><th>Concepto</th><th>Dato</th></tr></thead>
        <tbody>${filas.map(([a, b]) => `<tr><th>${escaparHtml(a)}</th><td class="rcv-num">${b}</td></tr>`).join("")}</tbody>
        <tfoot><tr><th>${escaparHtml(pieEtiqueta)}</th><td class="rcv-num">${pieValor}</td></tr></tfoot>
      </table>
    </section>`;
}

function etiquetaBaseApertura(mes) {
  const [anio, mm] = String(mes || "").split("-").map(Number);
  if (!anio || !mm) return "Base de apertura";
  if (mm === 10) return "Base al 30 de septiembre";
  const prev = mm === 1 ? 12 : mm - 1;
  const anioPrev = mm === 1 ? anio - 1 : anio;
  const nombre = MESES[prev - 1] || "";
  const ultimos = [31, (anioPrev % 4 === 0 && (anioPrev % 100 !== 0 || anioPrev % 400 === 0)) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return `Base al ${ultimos[prev - 1]} de ${String(nombre).toLowerCase()}`;
}

function portada({ nombre, cargo, mesInfo }) {
  return `
    <section class="rcv-page rcv-page--portada">
      ${logoImg("rcv-logo--portada")}
      <div class="rcv-portada">
        <p class="rcv-portada__eyebrow">REPORTE INDIVIDUAL · ${escaparHtml(mesInfo.mayus)}</p>
        <h1 class="rcv-portada__titulo">Reporte compensación variable -<br>Periodo de transición</h1>
        <p class="rcv-portada__quien">${escaparHtml(nombre)}${cargo ? `  ·  ${escaparHtml(cargo)}` : ""}</p>
        <p class="rcv-portada__mes">${escaparHtml(mesInfo.titulo)}</p>
      </div>
    </section>`;
}

function paginaIndicadores({
  caso, nombre, cargo, mesInfo,
  minis, ventasHtml, indBase, indDiv, indSat, score, factor,
}) {
  return `
    <section class="rcv-page rcv-page--indicadores">
      ${cabeceraCaso({ ...caso, nombre, cargo })}
      <h2 class="rcv-titulo">Perfil de compensación, indicadores y score con la política nueva</h2>
      <div class="rcv-minis">${minis}</div>
      ${ventasHtml}
      <div class="rcv-inds">${indBase}${indDiv}${indSat}</div>
      <div class="rcv-score">
        <div class="rcv-score__caja">
          <div><span>Score integral</span><strong>${score}</strong></div>
          <div><span>Factor de pago</span><strong>${factor}</strong></div>
        </div>
        <p class="rcv-score__nota">Score ${score} → factor ${factor} según la curva del numeral 5.8.</p>
      </div>
      ${piePagina(mesInfo, 2)}
    </section>`;
}

function paginaTransicion({
  caso, nombre, cargo, mesInfo,
  tablaAnterior, tablaNueva, aplica, variablePagar, diferencia,
}) {
  const transicion = obtenerParametros().transicion || {};
  const desde = String(transicion.desde || "2026-10").slice(5, 7);
  const hasta = String(transicion.hasta || "2026-12").slice(5, 7);
  const labelMes = (mm) => (MESES[Number(mm) - 1] || "").slice(0, 3).toLowerCase();
  const rango = `${labelMes(desde)}–${labelMes(hasta)}`;
  return `
    <section class="rcv-page rcv-page--transicion rcv-page--ultima">
      ${cabeceraCaso({ ...caso, nombre, cargo })}
      <h2 class="rcv-titulo">Política anterior frente a política nueva y régimen de transición</h2>
      <div class="rcv-dos">
        <section class="rcv-panel rcv-panel--ant">
          <h3>Política anterior · comisión sobre producción</h3>
          <table class="rcv-tabla rcv-tabla--kv">${tablaAnterior}</table>
        </section>
        <section class="rcv-panel rcv-panel--nueva">
          <h3>Política nueva (actual) · score y factor de pago</h3>
          <table class="rcv-tabla rcv-tabla--kv">${tablaNueva}</table>
        </section>
      </div>
      <div class="rcv-barra-trans">
        <div><span>Régimen de transición (${escaparHtml(rango)})</span><strong>Se paga el mayor de los dos cálculos</strong></div>
        <div><span>Política que aplica</span><strong>${escaparHtml(aplica)}</strong></div>
        <div><span>Variable a pagar</span><strong>${variablePagar}</strong></div>
        <div><span>Diferencia nueva − anterior</span><strong>${diferencia}</strong></div>
      </div>
      ${piePagina(mesInfo, 3)}
    </section>`;
}

function minisPerfil({ basico, objetivo, oportunidad, variableMax, ingresoMax }) {
  return [
    tarjetaMini("Salario básico", dinero(basico)),
    tarjetaMini("Ingreso mensual objetivo", dinero(objetivo)),
    tarjetaMini("Oportunidad variable", dinero(oportunidad)),
    tarjetaMini("Variable máxima (120 %)", dinero(variableMax)),
    tarjetaMini("Ingreso máximo", dinero(ingresoMax)),
  ].join("");
}

/** HTML completo del reporte individual de un comercial (3 páginas). */
export function htmlReporteCvComercial(resultado, { mes, casoIndex, casoTotal } = {}) {
  const parametros = obtenerParametros();
  const mesInfo = mesPartes(mes);
  const comercial = resultado.comercial || {};
  const enc = encabezadoDe(comercial);
  const nombre = enc.nombreOficial || resultado.nombre || comercial.nombre;
  const cargo = enc.cargo || comercial.cargo || "";
  const basico = comercial.basico;
  const oportunidad = comercial.oportunidad;
  const objetivo = basico != null && oportunidad != null ? basico + oportunidad : null;
  const variableMax = oportunidad == null ? null : oportunidad * (parametros.topeIndicador ?? 1.2);
  const ingresoMax = basico == null || variableMax == null ? null : basico + variableMax;
  const base = resultado.baseSocial || {};
  const score = resultado.score == null ? "Pendiente" : num(resultado.score);
  const factor = resultado.factor == null ? "Pendiente" : pct(resultado.factor);
  const serNeutral = resultado.neutrales?.serfiscal;
  const innNeutral = resultado.neutrales?.innovacion;
  const satNeutral = resultado.neutrales?.satisfaccion;
  const ptsSer = resultado.puntos?.serfiscal;
  const ptsInn = resultado.puntos?.innovacion;
  const ptsSat = resultado.puntos?.satisfaccion;
  const ptsBase = resultado.puntos?.baseSocial;

  const indBase = bloqueIndicador(
    "5.5 · Base social",
    base.neutral
      ? [["Primer mes", "Neutral (100 %)"]]
      : [
        [etiquetaBaseApertura(mes), entero(base.baseInicio)],
        ["Ingresos / retiros", `${base.ingresos == null ? "—" : `+${entero(base.ingresos)}`} / ${base.retiros == null ? "—" : `−${entero(base.retiros)}`}`],
        ["Cierre del mes", entero(base.cierre)],
        ["Meta", entero(base.meta)],
        ["Cumplimiento", pct(base.cumplimiento)],
      ],
    "Puntos (de 20)",
    ptsBase == null ? "Pendiente" : num(ptsBase),
  );

  const indDiv = bloqueIndicador(
    "5.6 · Diversificación",
    [
      ["SERFISCAL", serNeutral ? "Sin medición" : (resultado.comercial?.serfiscal ?? "—")],
      ["Innovación", innNeutral ? "Sin medición" : `${entero(resultado.comercial?.ofertasAprobadas)} ofertas`],
    ],
    "Puntos 10 + 10" + (serNeutral || innNeutral ? " (neutral)" : ""),
    (ptsSer == null || ptsInn == null) ? "Pendiente" : num((Number(ptsSer) || 0) + (Number(ptsInn) || 0)),
  );

  const indSat = bloqueIndicador(
    "5.7 · Satisfacción",
    [
      ["Satisfacción obtenida", satNeutral ? "Sin medición" : (resultado.comercial?.satisfaccion ?? "—")],
      ["Esperada", entero(parametros.satisfaccion?.meta ?? 80)],
    ],
    "Puntos de 15" + (satNeutral ? " (neutral)" : ""),
    ptsSat == null ? "Pendiente" : num(ptsSat),
  );

  const tramo = resultado.anteriorTramos || {};
  const misionAnt = tramo.mision || resultado.misionAnterior || {};
  const nMision = Number(misionAnt.facturas) || 0;
  const valorMision = Number(misionAnt.valor ?? misionAnt.valorTotal) || 0;
  const valorPorFactura = misionAnt.valorPorFactura ?? parametros.mision?.valorFacturaAnterior;
  const prodCancelada = tramo.produccion;
  const baseComision = tramo.produccionComision ?? tramo.produccion;
  const ingresoAnt = basico == null || tramo.comision == null ? null : basico + tramo.comision;
  const pagoNuevo = resultado.pagoNuevo;
  const ingresoNuevo = basico == null || pagoNuevo == null ? null : basico + pagoNuevo;
  const esquema = resultado.transicion?.esquema;
  const aplica = !esquema || esquema === "pendiente"
    ? "Pendiente"
    : (esquema === "anterior" ? "Esquema anterior" : "Política nueva");
  const variablePagar = resultado.pagoAjustado ?? resultado.transicion?.pagada;
  const diferencia = pagoNuevo == null || tramo.comision == null ? null : pagoNuevo - tramo.comision;

  const sinAnterior = comercial.tieneEsquemaAnterior === false;
  const tablaAnterior = sinAnterior
    ? filaKV("Esquema anterior", "No aplica")
    : [
      filaKV("Meta mensual", dinero(tramo.meta)),
      filaKV("Producción cancelada (Edu/AT + BTL)", dinero(prodCancelada)),
      nMision ? filaKV(`Misión (${nMision} × ${dinero(valorPorFactura)})`, dinero(valorMision)) : "",
      filaKV("Base de comisión", dinero(baseComision)),
      filaKV("Cumplimiento (base ÷ meta)", pct(tramo.cumplimiento)),
      filaKV("Porcentaje de comisión", pct(tramo.tasa)),
      filaKV("Comisión política anterior", dinero(tramo.comision), { fuerte: true }),
      filaKV("Ingreso total (básico + comisión)", dinero(ingresoAnt), { fuerte: true }),
    ].join("");

  const tablaNueva = [
    filaKV("Oportunidad variable", dinero(oportunidad)),
    filaKV("Score integral", score),
    filaKV("Factor de pago (curva 5.8)", factor),
    filaKV("Salario básico", dinero(basico)),
    filaKV("Variable política nueva", dinero(pagoNuevo), { fuerte: true }),
    filaKV("Ingreso total (básico + variable)", dinero(ingresoNuevo), { fuerte: true }),
  ].join("");

  const caso = { casoIndex, casoTotal };
  return `
    <div class="ficha-impresion ficha-impresion--rcv" data-reporte-nombre="${escaparHtml(nombreArchivoReporte(nombre, mes))}">
      ${portada({ nombre, cargo, mesInfo })}
      ${paginaIndicadores({
        caso, nombre, cargo, mesInfo,
        minis: minisPerfil({ basico, objetivo, oportunidad, variableMax, ingresoMax }),
        ventasHtml: productosReporte(resultado.detalleVentas, resultado.ventas, resultado.metas, resultado.puntos?.ventas, parametros.pesos?.ventas ?? 45),
        indBase, indDiv, indSat, score, factor,
      })}
      ${paginaTransicion({
        caso, nombre, cargo, mesInfo,
        tablaAnterior, tablaNueva, aplica,
        variablePagar: dinero(variablePagar),
        diferencia: dineroFirmado(diferencia),
      })}
    </div>`;
}

/** HTML completo del reporte del director (3 páginas). */
export function htmlReporteCvDirector(liquidacion, { mes, casoIndex, casoTotal } = {}) {
  const parametros = obtenerParametros();
  const mesInfo = mesPartes(mes);
  const director = liquidacion.director || {};
  const enc = encabezadoDirector(parametros.director || {});
  const nombre = enc.nombreOficial || parametros.director?.nombre || "Director";
  const cargo = enc.cargo || parametros.director?.cargo || "Director Comercial y de Marketing Nacional";
  const basico = parametros.director?.basico;
  const oportunidad = parametros.director?.oportunidad;
  const objetivo = enc.control?.imr ?? (basico != null && oportunidad != null ? basico + oportunidad : null)
    ?? (basico != null && oportunidad != null ? basico + oportunidad : null);
  const imr = basico != null && oportunidad != null ? basico + oportunidad : objetivo;
  const variableMax = oportunidad == null ? null : oportunidad * (parametros.topeIndicador ?? 1.2);
  const ingresoMax = basico == null || variableMax == null ? null : basico + variableMax;
  const elegido = director.elegido || director.totales || {};
  const score = elegido.score == null ? "Pendiente" : num(elegido.score);
  const factor = elegido.factor == null ? "Pendiente" : pct(elegido.factor);
  const pagoNuevo = elegido.pago;
  const anterior = director.anterior || {};
  const nMision = Number(anterior.mision?.unidades ?? anterior.mision?.facturas) || 0;
  const valorMision = Number(anterior.mision?.valor) || 0;
  const valorPorFactura = anterior.mision?.valorPorFactura ?? parametros.mision?.valorFacturaAnterior;
  const ingresoAnt = basico == null || director.pagoAnterior == null ? null : basico + director.pagoAnterior;
  const ingresoNuevo = basico == null || pagoNuevo == null ? null : basico + pagoNuevo;
  const esquema = director.transicion?.esquema;
  const aplica = !esquema || esquema === "pendiente"
    ? "Pendiente"
    : (esquema === "anterior" ? "Esquema anterior" : "Política nueva");
  const diferencia = pagoNuevo == null || director.pagoAnterior == null ? null : pagoNuevo - director.pagoAnterior;

  const indBase = bloqueIndicador(
    "5.5 · Base social",
    [
      ["Cierre del equipo (suma)", entero(director.puntos?.baseCierre)],
      ["Meta del director", entero(director.puntos?.baseMeta)],
      ["Cumplimiento", pct(director.puntos?.baseCumplimiento)],
    ],
    "Puntos (de 20)",
    director.puntos?.baseSocial == null ? "Pendiente" : num(director.puntos.baseSocial),
  );

  const equipo = liquidacion.resultados || [];
  const medSer = equipo.filter((r) => !r.neutrales?.serfiscal).length;
  const medInn = equipo.filter((r) => !r.neutrales?.innovacion).length;
  const indDiv = bloqueIndicador(
    "5.6 · Diversificación",
    [
      ["SERFISCAL (promedio)", medSer ? `${medSer} con dato` : "Sin medición"],
      ["Innovación con dato", `${medInn} de ${equipo.length}`],
    ],
    "Puntos 10 + 10" + (!medSer && !medInn ? " (neutral)" : ""),
    (director.puntos?.serfiscal == null || director.puntos?.innovacion == null)
      ? "Pendiente"
      : num((Number(director.puntos.serfiscal) || 0) + (Number(director.puntos.innovacion) || 0)),
  );

  const indSat = bloqueIndicador(
    "5.7 · Satisfacción",
    [
      ["Promedio medido", equipo.every((r) => r.neutrales?.satisfaccion) ? "Sin medición" : "Con dato"],
      ["Esperada", entero(parametros.satisfaccion?.meta ?? 80)],
    ],
    "Puntos de 15" + (equipo.every((r) => r.neutrales?.satisfaccion) ? " (neutral)" : ""),
    director.puntos?.satisfaccion == null ? "Pendiente" : num(director.puntos.satisfaccion),
  );

  const tablaAnterior = [
    filaKV("Facturación Edu/AT + Jornada", dinero(anterior.baseFacturacion ?? anterior.base)),
    nMision ? filaKV(`Misión (${nMision} × ${dinero(valorPorFactura)})`, dinero(valorMision)) : "",
    filaKV("Base de comisión del equipo", dinero(anterior.base)),
    filaKV("Meta / cumplimiento", "No aplica"),
    filaKV("Porcentaje de comisión", pct(anterior.tasa)),
    filaKV("Comisión política anterior", dinero(director.pagoAnterior), { fuerte: true }),
    filaKV("Ingreso total (básico + comisión)", dinero(ingresoAnt), { fuerte: true }),
  ].join("");

  const tablaNueva = [
    filaKV("Oportunidad variable", dinero(oportunidad)),
    filaKV("Score integral", score),
    filaKV("Factor de pago (curva 5.8)", factor),
    filaKV("Salario básico", dinero(basico)),
    filaKV("Variable política nueva", dinero(pagoNuevo), { fuerte: true }),
    filaKV("Ingreso total (básico + variable)", dinero(ingresoNuevo), { fuerte: true }),
  ].join("");

  const caso = { casoIndex, casoTotal };
  return `
    <div class="ficha-impresion ficha-impresion--rcv ficha-impresion--director" data-reporte-nombre="${escaparHtml(nombreArchivoReporte(nombre, mes))}">
      ${portada({ nombre, cargo, mesInfo })}
      ${paginaIndicadores({
        caso, nombre, cargo, mesInfo,
        minis: minisPerfil({
          basico,
          objetivo: imr,
          oportunidad,
          variableMax,
          ingresoMax,
        }),
        ventasHtml: productosReporte(director.detalleVentas, director.ventasEquipo, director.metasEquipo, director.puntos?.ventas, parametros.pesos?.ventas ?? 45),
        indBase, indDiv, indSat, score, factor,
      })}
      ${paginaTransicion({
        caso, nombre, cargo, mesInfo,
        tablaAnterior, tablaNueva, aplica,
        variablePagar: dinero(director.pagoAjustado ?? director.transicion?.pagada),
        diferencia: dineroFirmado(diferencia),
      })}
    </div>`;
}
