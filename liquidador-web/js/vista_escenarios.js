/**
 * Pestaña «Comparación de escenarios» (protegida con clave de sesión).
 * Comparativo: política anterior, nueva oficial y escenario de Misión (solo ejecución).
 * No cambia las fichas, el Equipo ni los Excel oficiales. Simulación. No es un pago oficial.
 */
import { bloquear, candadoConfigurado, desbloquear, estaDesbloqueado } from "./candado.js";
import { compararEscenariosCompleto, configMision, desglosePersonaCompleto } from "./escenarios.js";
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
        <p>Política anterior, nueva oficial y escenario de Misión (solo ejecución al % de lo producido).</p>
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
  </tr>`;
}

function formatearPaso(valor, tipo) {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "—";
  if (tipo === "pesos") return moneda(valor);
  if (tipo === "factor") return textoFactor(valor);
  if (tipo === "pct") return `${(Number(valor) * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
  if (tipo === "decimal") return decimal(valor);
  if (tipo === "esquema") return nombreEsquema(valor);
  return String(valor);
}

function celdaCambio(oficial, actual, tipo) {
  const texto = formatearPaso(actual, tipo);
  if (tipo === "esquema") {
    const cambio = oficial !== actual;
    return `<td class="${cambio ? "celda-cambio" : ""}">${escaparHtml(texto)}</td>`;
  }
  const a = oficial === null || oficial === undefined ? null : Number(oficial);
  const b = actual === null || actual === undefined ? null : Number(actual);
  const cambio = a !== null && b !== null && Math.abs(a - b) > 1e-9;
  return `<td class="dinero ${cambio ? "celda-cambio" : ""}">${escaparHtml(texto)}</td>`;
}

function narracionPersona(item, factorA) {
  const partes = [];
  const scoreCaeA = item.scoreOficial != null && item.scoreA != null && item.scoreA < item.scoreOficial - 0.01;
  if (scoreCaeA) {
    partes.push(`El score baja de ${decimal(item.scoreOficial)} a ${decimal(item.scoreA)} porque Misión entra solo al ${textoFactor(factorA)} de lo producido y la meta no baja.`);
  }
  if (item.esquemaOficial !== item.esquemaA) {
    partes.push(`Eso hace que el esquema ganador pase de «${nombreEsquema(item.esquemaOficial)}» a «${nombreEsquema(item.esquemaA)}».`);
  } else if (Math.round(item.difA || 0) === 0) {
    partes.push("El valor a pagar no cambia: el esquema anterior (igual en oficial y escenario) sigue ganando o el pago nuevo no se mueve.");
  }
  if (Math.round(item.difA || 0) !== 0) {
    partes.push(`Resultado vs oficial: ${firmado(item.difA)}.`);
  }
  return partes.join(" ") || "Sin diferencia material frente al oficial.";
}

function htmlDesglosePersona(item, factorA) {
  const desglose = desglosePersonaCompleto(item, { factorA });
  const filas = desglose.pasos.map((paso) => `
    <tr>
      <th scope="row">
        <span class="desglose-paso__titulo">${escaparHtml(paso.etiqueta)}</span>
        <span class="desglose-paso__ayuda">${escaparHtml(paso.ayuda)}</span>
      </th>
      <td class="dinero">${escaparHtml(formatearPaso(paso.oficial, paso.tipo))}</td>
      ${celdaCambio(paso.oficial, paso.a, paso.tipo)}
    </tr>`).join("");
  const abierto = Math.round(item.difA || 0) !== 0;
  return `
    <details class="desglose-persona" ${abierto ? "open" : ""}>
      <summary>
        <span class="desglose-persona__nombre">${escaparHtml(item.nombre)}</span>
        <span class="desglose-persona__deltas">
          <span class="${claseDiferencia(item.difA)}">Δ ${firmado(item.difA)}</span>
        </span>
      </summary>
      <p class="desglose-persona__narracion">${escaparHtml(narracionPersona(item, factorA))}</p>
      <div class="tabla-scroll">
        <table class="tabla tabla-desglose-escenario">
          <thead>
            <tr>
              <th>Qué mira</th>
              <th>Oficial</th>
              <th>Escenario<br><small>ejecución ${textoFactor(factorA)}</small></th>
            </tr>
          </thead>
          <tbody>${filas}</tbody>
        </table>
      </div>
    </details>`;
}

function bloqueGuia(comparacion) {
  return `
    <article class="tarjeta escenarios-guia">
      <h2>Cómo leer la diferencia</h2>
      <ol class="escenarios-guia__lista">
        <li><strong>Misión producida</strong> (BASE del archivo) es la misma en oficial y en el escenario.</li>
        <li>El escenario multiplica esa producción por ${textoFactor(comparacion.factorA)} solo dentro de la política nueva. La meta no baja → suele bajar el cumplimiento de Misión y el score.</li>
        <li>El <strong>esquema anterior no cambia</strong>. En transición se paga el mayor entre anterior y nueva: por eso a veces el Δ es $ 0 aunque la «Nueva» sí se mueva.</li>
      </ol>
      <p class="ayuda-campo">Abre cada persona abajo para ver el paso a paso. Las celdas en amarillo suave son las que cambian frente al oficial.</p>
    </article>`;
}

function bloqueDesglose(comparacion) {
  return `
    <article class="tarjeta" id="desglose-escenarios">
      <div class="titulo-con-accion">
        <div>
          <h2>Desglose punto a punto</h2>
          <p>Misma liquidación, paso a paso: qué entra de Misión, score, esquema y valor a pagar.</p>
        </div>
      </div>
      ${bloqueGuia(comparacion)}
      <div class="desglose-lista">
        ${comparacion.filas.map((item) => htmlDesglosePersona(item, comparacion.factorA)).join("")}
      </div>
    </article>`;
}

function htmlDesbloqueado(comparacion, mes) {
  const { filas, total } = comparacion;
  const acciones = `<div class="acciones-tarjeta">
      <button type="button" class="boton" id="btn-exportar-escenarios">Exportar comparativo a Excel</button>
      <button type="button" class="boton" id="btn-bloquear-escenarios">Bloquear</button>
    </div>`;
  return `${cabecera(acciones)}
    <p class="aviso-escenario">${AVISO}</p>
    <div class="kpis kpis--tres escenarios-kpis">
      <article class="tarjeta kpi"><p class="kpi__etiqueta">Oficial a pagar</p><p class="kpi__valor">${moneda(total.oficial)}</p><p class="kpi__etiqueta">${escaparHtml(mesTitulo(mes))} · sin BTL</p></article>
      <article class="tarjeta kpi"><p class="kpi__etiqueta">Escenario (ejecución ${textoFactor(comparacion.factorA)})</p><p class="kpi__valor">${moneda(total.pagoA)}</p><p class="kpi__etiqueta">Δ ${firmado(total.difA)}</p></article>
      <article class="tarjeta kpi"><p class="kpi__etiqueta">Factor del escenario</p><p class="kpi__valor" style="font-size:1rem">${textoFactor(comparacion.factorA)}</p><p class="kpi__etiqueta"><button type="button" class="enlace-boton" data-ir-panel="parametros">Parámetros › Escenarios</button></p></article>
    </div>
    <article class="tarjeta">
      <div class="tabla-scroll">
        <table class="tabla tabla-escenarios">
          <thead>
            <tr>
              <th>Persona</th>
              <th>Anterior</th>
              <th>Nueva oficial</th>
              <th>Oficial a pagar</th>
              <th>Score esc.</th>
              <th>Nueva esc.</th>
              <th>Se pagaría</th>
              <th>Δ vs oficial</th>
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
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="ayuda-equipo">Sin BTL y sin ajustes manuales en la comparación. ${AVISO}</p>
    </article>
    ${bloqueDesglose(comparacion)}`;
}

/** Excel hojas Comparativo + Desglose. */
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
    "Score escenario": dos(item.scoreA),
    "Nueva escenario": redondo(item.nuevaA),
    "Esquema escenario": nombreEsquema(item.esquemaA || ""),
    "Pago escenario": redondo(item.pagoA),
    "Δ vs oficial": redondo(item.difA),
  }));
  filas.push({
    Persona: "Total equipo",
    "Pago anterior": redondo(comparacion.total.anterior),
    "Pago nueva oficial": redondo(comparacion.total.nuevaOficial),
    "Oficial a pagar": redondo(comparacion.total.oficial),
    "Pago escenario": redondo(comparacion.total.pagoA),
    "Δ vs oficial": redondo(comparacion.total.difA),
  });
  const parametros = obtenerParametros();
  const encabezado = [
    ...lineasEncabezadoExport(parametros, mes).map((linea) => [linea]),
    [`Comparativo · ${mesTitulo(mes)} · ejecución ${textoFactor(comparacion.factorA)}`],
  ];
  const hoja = window.XLSX.utils.aoa_to_sheet(encabezado);
  window.XLSX.utils.sheet_add_json(hoja, filas, { origin: `A${encabezado.length + 2}` });
  window.XLSX.utils.sheet_add_aoa(hoja, [[lineasEncabezadoExport(parametros, mes)[0]]], { origin: `A${filas.length + encabezado.length + 4}` });

  const filasDesglose = [];
  const celdaExport = (valor, tipo) => {
    if (valor === null || valor === undefined) return "";
    if (tipo === "esquema") return nombreEsquema(valor);
    if (tipo === "factor" || tipo === "pct") return valor;
    if (tipo === "decimal") return dos(valor);
    return redondo(valor);
  };
  comparacion.filas.forEach((persona) => {
    const desglose = desglosePersonaCompleto(persona, { factorA: comparacion.factorA });
    desglose.pasos.forEach((paso) => {
      filasDesglose.push({
        Persona: persona.nombre,
        Paso: paso.etiqueta,
        Oficial: celdaExport(paso.oficial, paso.tipo),
        Escenario: celdaExport(paso.a, paso.tipo),
        Ayuda: paso.ayuda,
      });
    });
  });
  const hojaDesglose = window.XLSX.utils.aoa_to_sheet([
    ...lineasEncabezadoExport(parametros, mes).map((linea) => [linea]),
    ["Desglose punto a punto Oficial · Escenario"],
  ]);
  window.XLSX.utils.sheet_add_json(hojaDesglose, filasDesglose, { origin: "A4" });

  const libro = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(libro, hoja, "Comparativo");
  window.XLSX.utils.book_append_sheet(libro, hojaDesglose, "Desglose");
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
  if (factor === null) {
    panel.innerHTML = `${cabecera()}<article class="tarjeta"><h2>Falta el factor del escenario</h2><p>Complétalo en Parámetros › Escenarios.</p><button type="button" class="boton" data-ir-panel="parametros">Ir a Parámetros</button><p class="aviso-escenario">${AVISO}</p></article>`;
  } else {
    try {
      ultimaComparacion = compararEscenariosCompleto(entradas, parametros, liquidacion);
      panel.innerHTML = htmlDesbloqueado(ultimaComparacion, entradas.mes);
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
