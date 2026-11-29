/**
 * Pestaña «Comparación de escenarios» (protegida con clave de sesión).
 * Corre el mismo motor dos veces: la liquidación actual (oficial) y el escenario de Misión.
 * No cambia las fichas, el Equipo ni los Excel oficiales. Simulación. No es un pago oficial.
 */
import { bloquear, candadoConfigurado, desbloquear, estaDesbloqueado } from "./candado.js";
import { compararEscenarioMision, configMision } from "./escenarios.js";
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
        <p>Misión internacional en la política nueva: lo de hoy contra contar solo un porcentaje de lo producido.</p>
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
    <td class="dinero">${esDirector ? `<small class="ayuda-campo">equipo</small> ` : ""}${moneda(item.misionProducida)}</td>
    <td class="num">${decimal(item.scoreActual)}</td>
    <td class="num">${decimal(item.scoreEscenario)}</td>
    <td class="dinero">${moneda(item.nuevaActual)}</td>
    <td class="dinero">${moneda(item.nuevaEscenario)}</td>
    <td class="dinero">${moneda(item.anterior)}</td>
    <td>${marcaEsquema(item.esquemaActual)} <strong class="dinero">${moneda(item.pagoActual)}</strong></td>
    <td>${marcaEsquema(item.esquemaEscenario)} <strong class="dinero">${moneda(item.pagoEscenario)}</strong></td>
    <td class="dinero ${claseDiferencia(item.diferencia)}"><strong>${firmado(item.diferencia)}</strong></td>
  </tr>`;
}

function explicacion(comparacion) {
  const factor = textoFactor(comparacion.factor);
  const cambian = comparacion.filas.filter((item) => item.diferencia !== null && Math.round(item.diferencia) !== 0);
  const total = comparacion.total.diferencia;
  const base = `En el escenario, Misión internacional entra a las ventas de la política nueva con el ${factor} de lo producido por cada comercial (hoy entra el 100 %). La meta de Misión no cambia, así que baja el cumplimiento de ventas y con él el score. El esquema anterior (unidades × valor por misión) es el mismo en los dos casos y en la transición se paga el mayor de los dos esquemas.`;
  const efecto = cambian.length === 0
    ? " Con los datos de este mes el pago no cambia para nadie: quien cobra por el esquema anterior no lo nota."
    : ` Cambia el pago de ${cambian.length} ${cambian.length === 1 ? "persona" : "personas"}; el total del equipo varía ${firmado(total)}.`;
  return base + efecto;
}

function htmlDesbloqueado(comparacion, mes) {
  const { filas, total } = comparacion;
  const cambian = filas.filter((item) => item.diferencia !== null && Math.round(item.diferencia) !== 0).length;
  const acciones = `<div class="acciones-tarjeta">
      <button type="button" class="boton" id="btn-exportar-escenarios">Exportar comparación a Excel</button>
      <button type="button" class="boton" id="btn-bloquear-escenarios">Bloquear</button>
    </div>`;
  return `${cabecera(acciones)}
    <p class="aviso-escenario">${AVISO}</p>
    <div class="kpis kpis--cuatro escenarios-kpis">
      <article class="tarjeta kpi"><p class="kpi__etiqueta">Misión que cuenta en el escenario</p><p class="kpi__valor">${textoFactor(comparacion.factor)}</p><p class="kpi__etiqueta"><button type="button" class="enlace-boton" data-ir-panel="parametros">Cambiar en Parámetros › Escenarios</button></p></article>
      <article class="tarjeta kpi"><p class="kpi__etiqueta">Total actual (sin BTL)</p><p class="kpi__valor">${moneda(total.pagoActual)}</p><p class="kpi__etiqueta">${escaparHtml(mesTitulo(mes))} · comerciales + director</p></article>
      <article class="tarjeta kpi"><p class="kpi__etiqueta">Total escenario (sin BTL)</p><p class="kpi__valor">${moneda(total.pagoEscenario)}</p><p class="kpi__etiqueta">Misión al ${textoFactor(comparacion.factor)} en política nueva</p></article>
      <article class="tarjeta kpi ${total.diferencia < 0 ? "kpi--aviso" : ""}"><p class="kpi__etiqueta">Diferencia del equipo</p><p class="kpi__valor">${firmado(total.diferencia)}</p><p class="kpi__etiqueta">${cambian === 0 ? `Nadie cambia de pago (${filas.length} personas)` : `Cambia el pago de ${cambian} de ${filas.length}`}</p></article>
    </div>
    <article class="tarjeta escenarios-explicacion"><p>${escaparHtml(explicacion(comparacion))}</p></article>
    <article class="tarjeta">
      <div class="tabla-scroll">
        <table class="tabla tabla-escenarios">
          <thead>
            <tr><th rowspan="2">Persona</th><th rowspan="2">Misión producida</th><th colspan="2" class="grupo-col">Score</th><th colspan="2" class="grupo-col">Política nueva</th><th rowspan="2">Esquema anterior</th><th colspan="2" class="grupo-col">Se paga (mayor de los dos)</th><th rowspan="2">Diferencia</th></tr>
            <tr><th>Actual</th><th>Escenario</th><th>Actual</th><th>Escenario</th><th>Actual</th><th>Escenario</th></tr>
          </thead>
          <tbody>${filas.map(filaHtml).join("")}</tbody>
          <tfoot><tr class="fila-total"><td>Total equipo</td><td></td><td></td><td></td><td></td><td></td><td></td><td class="dinero">${moneda(total.pagoActual)}</td><td class="dinero">${moneda(total.pagoEscenario)}</td><td class="dinero ${claseDiferencia(total.diferencia)}">${firmado(total.diferencia)}</td></tr></tfoot>
        </table>
      </div>
      <p class="ayuda-equipo">Sin BTL y sin ajustes manuales. La fila del director usa el score del equipo: su Misión es la suma de los comerciales con el mismo porcentaje. ${AVISO}</p>
    </article>`;
}

/** Excel de la comparación con el aviso de simulación arriba. */
export function exportarComparacion(comparacion, mes) {
  if (!window.XLSX) {
    window.alert("No cargó la librería de Excel.");
    return;
  }
  const redondo = (v) => (v === null || v === undefined ? "" : Math.round(v));
  const dos = (v) => (v === null || v === undefined ? "" : Math.round(v * 100) / 100);
  const filas = comparacion.filas.map((item) => ({
    Persona: item.nombre,
    "Misión producida": redondo(item.misionProducida),
    "Misión en ventas (actual)": redondo(item.misionActual),
    "Misión en ventas (escenario)": redondo(item.misionEscenario),
    "Score actual": dos(item.scoreActual),
    "Score escenario": dos(item.scoreEscenario),
    "Política nueva actual": redondo(item.nuevaActual),
    "Política nueva escenario": redondo(item.nuevaEscenario),
    "Esquema anterior": redondo(item.anterior),
    "Esquema que se paga (actual)": nombreEsquema(item.esquemaActual || ""),
    "Pago actual": redondo(item.pagoActual),
    "Esquema que se paga (escenario)": nombreEsquema(item.esquemaEscenario || ""),
    "Pago escenario": redondo(item.pagoEscenario),
    Diferencia: redondo(item.diferencia),
  }));
  filas.push({ Persona: "Total equipo", "Pago actual": redondo(comparacion.total.pagoActual), "Pago escenario": redondo(comparacion.total.pagoEscenario), Diferencia: redondo(comparacion.total.diferencia) });
  const hoja = window.XLSX.utils.aoa_to_sheet([
    [AVISO],
    [`Comparación de escenarios · ${mesTitulo(mes)} · Misión internacional al ${textoFactor(comparacion.factor)} de lo producido (solo política nueva)`],
    [explicacion(comparacion)],
  ]);
  window.XLSX.utils.sheet_add_json(hoja, filas, { origin: "A5" });
  window.XLSX.utils.sheet_add_aoa(hoja, [[AVISO]], { origin: `A${filas.length + 7}` });
  const libro = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(libro, hoja, "Comparación");
  window.XLSX.writeFile(libro, `comparacion_escenarios_${mes}.xlsx`);
}

/**
 * Pinta la pestaña. entradas = lo mismo que recibe liquidarMes; liquidacion = la oficial ya calculada.
 * Si está bloqueada, no calcula el escenario.
 */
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
  if (factor === null) {
    panel.innerHTML = `${cabecera()}<article class="tarjeta"><h2>Falta el porcentaje del escenario</h2><p>Escríbelo en Parámetros › Escenarios.</p><button type="button" class="boton" data-ir-panel="parametros">Ir a Parámetros</button><p class="aviso-escenario">${AVISO}</p></article>`;
  } else {
    try {
      ultimaComparacion = compararEscenarioMision(entradas, parametros, liquidacion);
      panel.innerHTML = htmlDesbloqueado(ultimaComparacion, entradas.mes);
    } catch (error) {
      panel.innerHTML = `${cabecera()}<article class="tarjeta"><h2>No se pudo armar el escenario</h2><p>${escaparHtml(error.message)}</p><p class="aviso-escenario">${AVISO}</p></article>`;
    }
  }
  panel.querySelector("#btn-exportar-escenarios")?.addEventListener("click", () => {
    if (!ultimaComparacion) return;
    exportarComparacion(ultimaComparacion, ultimoMes);
    avisoBreve("Excel de la comparación generado");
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
