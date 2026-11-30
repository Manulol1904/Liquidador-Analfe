/**
 * Pestaña «Comparación de escenarios» (protegida con clave de sesión).
 * Comparativo consolidado: oficial + Escenario A (solo ejecución) + Escenario B (meta y ejecución).
 * No cambia las fichas, el Equipo ni los Excel oficiales. Simulación. No es un pago oficial.
 */
import { bloquear, candadoConfigurado, desbloquear, estaDesbloqueado } from "./candado.js";
import { compararEscenariosCompleto, configMision, configMisionMetaYEjecucion } from "./escenarios.js";
import { obtenerParametros } from "./parametros.js";
import { lineasEncabezadoExport } from "./revision.js";
import { avisoBreve, escaparHtml, nombreEsquema } from "./utilidades.js";

const AVISO = "Simulación. No es un pago oficial.";
let ultimaComparacion = null;
let ultimoMes = "";

function moneda(valor) {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "Pendiente";
  return `$ ${Math.round(valor).toLocaleString("es-CO")}`;
}

function firmado(valor) {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "Pendiente";
  const redondo = Math.round(valor);
  if (redondo === 0) return "$ 0";
  return `${redondo > 0 ? "+" : "−"} $ ${Math.abs(redondo).toLocaleString("es-CO")}`;
}

function decimal(valor) {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "Pendiente";
  return Number(valor).toLocaleString("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function textoFactor(factor) {
  return `${(Number(factor) * 100).toLocaleString("es-CO", { maximumFractionDigits: 2 })} %`;
}

function mesTitulo(valor) {
  const nombres = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  const [anio, mes] = String(valor || "").split("-");
  return nombres[Number(mes) - 1] ? `${nombres[Number(mes) - 1]} ${anio}` : String(valor || "");
}

function marcaEsquema(esquema) {
  if (esquema === "nueva") return `<span class="badge badge--paga badge--esquema-nueva">Nueva</span>`;
  if (esquema === "anterior") return `<span class="badge badge--neutro badge--esquema-anterior">Anterior</span>`;
  return `<span class="badge badge--peligro">Falta un dato</span>`;
}

function claseDiferencia(valor) {
  if (valor === null || valor === undefined) return "";
  if (Math.round(valor) < 0) return "dif-negativa";
  if (Math.round(valor) > 0) return "dif-positiva";
  return "dif-cero";
}

const ICONO_CANDADO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;

function cabecera(extra = "") {
  return `
    <div class="titulo-con-accion">
      <div>
        <h2 class="titulo-pagina">Comparación de escenarios</h2>
        <p>Comparativo consolidado: política anterior, nueva oficial, Escenario A (ejecución) y Escenario B (meta y ejecución).</p>
      </div>
      ${extra}
    </div>`;
}

function htmlBloqueado() {
  if (!candadoConfigurado()) {
    return `${cabecera()}
      <article class="tarjeta candado-escenarios">
        <div class="candado-escenarios__icono" aria-hidden="true">${ICONO_CANDADO}</div>
        <h2>Candado no configurado</h2>
        <p>Esta pestaña necesita una clave y todavía no se ha configurado ninguna. No hay clave por defecto.</p>
        <p class="ayuda-equipo">Para configurarla: en la carpeta liquidador-web ejecuta <code>node herramientas/clave_escenarios.mjs --escribir</code> y vuelve a empaquetar el HTML.</p>
        <p class="aviso-escenario">${AVISO}</p>
      </article>`;
  }
  return `${cabecera()}
    <article class="tarjeta candado-escenarios">
      <div class="candado-escenarios__icono" aria-hidden="true">${ICONO_CANDADO}</div>
      <h2>Pestaña protegida</h2>
      <p>Escribe la clave para ver la comparación. Queda abierta solo hasta que recargues o cierres la página.</p>
      <form class="candado-escenarios__form" id="form-candado" autocomplete="off">
        <label class="campo-param"><span class="campo-param__etiqueta">Clave</span><span class="caja-campo"><input class="entrada" type="password" id="clave-escenarios" autocomplete="off" aria-label="Clave de la comparación de escenarios"></span></label>
        <button type="submit" class="boton boton--primario" id="btn-desbloquear">Desbloquear</button>
      </form>
      <p class="candado-escenarios__error" id="error-candado" role="alert" hidden>Clave incorrecta.</p>
      <p class="aviso-escenario">${AVISO}</p>
    </article>`;
}

function filaHtml(item) {
  const esDirector = item.rol === "director";
  return `<tr class="${esDirector ? "fila-director" : ""}">
    <td class="equipo-nombre">${escaparHtml(item.nombre)}</td>
    <td class="dinero">${moneda(item.anterior)}</td>
    <td class="dinero">${moneda(item.nuevaOficial)}</td>
    <td>${marcaEsquema(item.esquemaOficial)} <strong class="dinero">${moneda(item.oficial)}</strong></td>
    <td class="num">${decimal(item.scoreA)}</td>
    <td class="dinero">${moneda(item.nuevaA)}</td>
    <td>${marcaEsquema(item.esquemaA)} <strong class="dinero">${moneda(item.pagoA)}</strong></td>
    <td class="dinero ${claseDiferencia(item.difA)}">${firmado(item.difA)}</td>
    <td class="num">${decimal(item.scoreB)}</td>
    <td class="dinero">${moneda(item.nuevaB)}</td>
    <td>${marcaEsquema(item.esquemaB)} <strong class="dinero">${moneda(item.pagoB)}</strong></td>
    <td class="dinero ${claseDiferencia(item.difB)}">${firmado(item.difB)}</td>
  </tr>`;
}

function bloqueSustento(parametros) {
  const t = parametros?.textosPolitica?.misionEscenarioB || {};
  const numeral = String(t.numeral || "").trim();
  const texto = t.texto || "Por completar: numeral de la política.";
  return `
    <article class="tarjeta">
      <h2>Sustento Escenario B (meta y ejecución)</h2>
      <p class="ayuda-campo">Editable en Parámetros › textos (numeral en amarillo). No redacta el liquidador el fundamento normativo.</p>
      <p><span class="badge ${numeral ? "badge--neutro" : "badge--aviso"}">${escaparHtml(numeral || "Por completar: numeral de la política")}</span></p>
      <p>${escaparHtml(texto)}</p>
      <p class="ayuda-campo">Ajustar la meta no implica reducir en igual proporción las ventas realizadas; el escenario solo cambia cuánto pesa Misión dentro del indicador de ventas.</p>
      <p class="ayuda-campo">Meta del director en B: ${parametros?.escenarios?.misionMetaYEjecucion?.aplicaMetaDirector ? "sí se escala" : "<strong>no se escala</strong> (supuesto pendiente de confirmar)"}.</p>
    </article>`;
}

function htmlDesbloqueado(comparacion, mes, parametros) {
  const { filas, total } = comparacion;
  const acciones = `<div class="acciones-tarjeta">
      <button type="button" class="boton" id="btn-exportar-escenarios">Exportar comparativo a Excel</button>
      <button type="button" class="boton" id="btn-bloquear-escenarios">Bloquear</button>
    </div>`;
  return `${cabecera(acciones)}
    <p class="aviso-escenario">${AVISO}</p>
    <div class="kpis kpis--cuatro escenarios-kpis">
      <article class="tarjeta kpi"><p class="kpi__etiqueta">Oficial a pagar</p><p class="kpi__valor">${moneda(total.oficial)}</p><p class="kpi__etiqueta">${escaparHtml(mesTitulo(mes))} · sin BTL</p></article>
      <article class="tarjeta kpi"><p class="kpi__etiqueta">Escenario A (ejecución ${textoFactor(comparacion.factorA)})</p><p class="kpi__valor">${moneda(total.pagoA)}</p><p class="kpi__etiqueta">Δ ${firmado(total.difA)}</p></article>
      <article class="tarjeta kpi"><p class="kpi__etiqueta">Escenario B (meta+ejec. ${textoFactor(comparacion.factorEjecucionB)})</p><p class="kpi__valor">${moneda(total.pagoB)}</p><p class="kpi__etiqueta">Δ ${firmado(total.difB)}</p></article>
      <article class="tarjeta kpi"><p class="kpi__etiqueta">Factores</p><p class="kpi__valor" style="font-size:1rem">A ${textoFactor(comparacion.factorA)} · B ej. ${textoFactor(comparacion.factorEjecucionB)} / meta ${textoFactor(comparacion.factorMetaB)}</p><p class="kpi__etiqueta"><button type="button" class="enlace-boton" data-ir-panel="parametros">Parámetros › Escenarios</button></p></article>
    </div>
    ${bloqueSustento(parametros)}
    <article class="tarjeta">
      <div class="tabla-scroll">
        <table class="tabla tabla-escenarios tabla-comparativo-completo">
          <thead>
            <tr>
              <th rowspan="2">Persona</th>
              <th rowspan="2">Anterior</th>
              <th rowspan="2">Nueva oficial</th>
              <th rowspan="2">Oficial a pagar</th>
              <th colspan="4" class="grupo-col">Escenario A (solo ejecución)</th>
              <th colspan="4" class="grupo-col">Escenario B (meta y ejecución)</th>
            </tr>
            <tr>
              <th>Score</th><th>Nueva</th><th>Se pagaría</th><th>Δ vs oficial</th>
              <th>Score</th><th>Nueva</th><th>Se pagaría</th><th>Δ vs oficial</th>
            </tr>
          </thead>
          <tbody>${filas.map(filaHtml).join("")}</tbody>
          <tfoot>
            <tr class="fila-total">
              <td>Total equipo</td>
              <td class="dinero">${moneda(total.anterior)}</td>
              <td class="dinero">${moneda(total.nuevaOficial)}</td>
              <td class="dinero">${moneda(total.oficial)}</td>
              <td></td><td></td>
              <td class="dinero">${moneda(total.pagoA)}</td>
              <td class="dinero ${claseDiferencia(total.difA)}">${firmado(total.difA)}</td>
              <td></td><td></td>
              <td class="dinero">${moneda(total.pagoB)}</td>
              <td class="dinero ${claseDiferencia(total.difB)}">${firmado(total.difB)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="ayuda-equipo">Sin BTL y sin ajustes manuales en la comparación. ${AVISO}</p>
    </article>`;
}

/** Excel hoja Comparativo. */
export function exportarComparacion(comparacion, mes) {
  if (!window.XLSX) {
    window.alert("No cargó la librería de Excel.");
    return;
  }
  const redondo = (v) => (v === null || v === undefined ? "" : Math.round(v));
  const dos = (v) => (v === null || v === undefined ? "" : Math.round(v * 100) / 100);
  const filas = comparacion.filas.map((item) => ({
    Persona: item.nombre,
    "Pago anterior": redondo(item.anterior),
    "Pago nueva oficial": redondo(item.nuevaOficial),
    "Oficial a pagar": redondo(item.oficial),
    "Esquema oficial": nombreEsquema(item.esquemaOficial || ""),
    "Score A": dos(item.scoreA),
    "Nueva A": redondo(item.nuevaA),
    "Esquema A": nombreEsquema(item.esquemaA || ""),
    "Pago A": redondo(item.pagoA),
    "Δ A": redondo(item.difA),
    "Score B": dos(item.scoreB),
    "Nueva B": redondo(item.nuevaB),
    "Esquema B": nombreEsquema(item.esquemaB || ""),
    "Pago B": redondo(item.pagoB),
    "Δ B": redondo(item.difB),
  }));
  filas.push({
    Persona: "Total equipo",
    "Pago anterior": redondo(comparacion.total.anterior),
    "Pago nueva oficial": redondo(comparacion.total.nuevaOficial),
    "Oficial a pagar": redondo(comparacion.total.oficial),
    "Pago A": redondo(comparacion.total.pagoA),
    "Δ A": redondo(comparacion.total.difA),
    "Pago B": redondo(comparacion.total.pagoB),
    "Δ B": redondo(comparacion.total.difB),
  });
  const parametros = obtenerParametros();
  const encabezado = [
    ...lineasEncabezadoExport(parametros, mes).map((linea) => [linea]),
    [`Comparativo consolidado · ${mesTitulo(mes)} · A ejecución ${textoFactor(comparacion.factorA)} · B meta ${textoFactor(comparacion.factorMetaB)} / ejecución ${textoFactor(comparacion.factorEjecucionB)}`],
    [`Meta director en B: ${comparacion.aplicaMetaDirector ? "sí" : "no (pendiente)"}`],
  ];
  const hoja = window.XLSX.utils.aoa_to_sheet(encabezado);
  window.XLSX.utils.sheet_add_json(hoja, filas, { origin: `A${encabezado.length + 2}` });
  window.XLSX.utils.sheet_add_aoa(hoja, [[lineasEncabezadoExport(parametros, mes)[0]]], { origin: `A${filas.length + encabezado.length + 4}` });
  const libro = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(libro, hoja, "Comparativo");
  window.XLSX.writeFile(libro, `comparativo_escenarios_${mes}.xlsx`);
}

export function pintarEscenarios(entradas, parametros, liquidacion) {
  const panel = document.querySelector("#panel-escenarios");
  if (!panel) return;
  ultimoMes = entradas.mes;
  if (!estaDesbloqueado()) {
    ultimaComparacion = null;
    panel.innerHTML = htmlBloqueado();
    const form = panel.querySelector("#form-candado");
    form?.addEventListener("submit", async (evento) => {
      evento.preventDefault();
      const campo = panel.querySelector("#clave-escenarios");
      const boton = panel.querySelector("#btn-desbloquear");
      boton.disabled = true;
      const ok = await desbloquear(campo.value).catch(() => false);
      campo.value = "";
      boton.disabled = false;
      if (!ok) {
        panel.querySelector("#error-candado").hidden = false;
        campo.focus();
        return;
      }
      avisoBreve("Comparación desbloqueada hasta recargar la página");
      document.dispatchEvent(new Event("escenarios-candado"));
      document.dispatchEvent(new Event("liquidacion-actualizada"));
    });
    return;
  }
  const { factor } = configMision(parametros);
  const cfgB = configMisionMetaYEjecucion(parametros);
  if (factor === null || cfgB.factorEjecucion === null || cfgB.factorMeta === null) {
    panel.innerHTML = `${cabecera()}<article class="tarjeta"><h2>Faltan factores del escenario</h2><p>Complétalos en Parámetros › Escenarios (A y B).</p><button type="button" class="boton" data-ir-panel="parametros">Ir a Parámetros</button><p class="aviso-escenario">${AVISO}</p></article>`;
  } else {
    try {
      ultimaComparacion = compararEscenariosCompleto(entradas, parametros, liquidacion);
      panel.innerHTML = htmlDesbloqueado(ultimaComparacion, entradas.mes, parametros);
    } catch (error) {
      panel.innerHTML = `${cabecera()}<article class="tarjeta"><h2>No se pudo armar el escenario</h2><p>${escaparHtml(error.message)}</p><p class="aviso-escenario">${AVISO}</p></article>`;
    }
  }
  panel.querySelector("#btn-exportar-escenarios")?.addEventListener("click", () => {
    if (!ultimaComparacion) return;
    exportarComparacion(ultimaComparacion, ultimoMes);
    avisoBreve("Excel del comparativo generado");
  });
  panel.querySelector("#btn-bloquear-escenarios")?.addEventListener("click", () => {
    bloquear();
    document.dispatchEvent(new Event("escenarios-candado"));
    document.dispatchEvent(new Event("liquidacion-actualizada"));
  });
  panel.querySelectorAll("[data-ir-panel]").forEach((boton) => {
    boton.addEventListener("click", () => {
      if (boton.dataset.irPanel === "parametros") document.dispatchEvent(new CustomEvent("parametros-grupo", { detail: "escenarios" }));
      document.dispatchEvent(new CustomEvent("mostrar-panel", { detail: boton.dataset.irPanel }));
    });
  });
}
