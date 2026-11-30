/**
 * Pestaña Control: Estado de revisión + Supuestos + Pendientes.
 * Simulación. No es un pago oficial.
 */

import { listarCriterios } from "./criterios.js";
import { registrarPendientes } from "./pendientes.js";
import { obtenerAvisosCarga, obtenerEventos, obtenerFacturacion, obtenerProduccionDetalle } from "./carga.js";
import { actualizarRuta, obtenerParametros } from "./parametros.js";
import {
  avisoNoEsFirma,
  claseBadgeEstado,
  establecerEstado,
  etiquetaEstado,
  lineasEncabezadoExport,
  resumenDatosParaHuella,
  revisionDelMes,
} from "./revision.js";
import { avisoBreve, escaparHtml } from "./utilidades.js";
import { estaDesbloqueado } from "./candado.js";

function moneda(valor) {
  if (valor === null || valor === undefined || Number.isNaN(Number(valor))) return "—";
  return `$ ${Math.round(Number(valor)).toLocaleString("es-CO")}`;
}

function mesActual() {
  return document.querySelector("#mes-carga")?.value || obtenerParametros().periodo?.meses?.[0] || "";
}

function resumenDatosMes() {
  return resumenDatosParaHuella({
    filas: obtenerFacturacion(),
    eventos: obtenerEventos(),
    filasProduccionDetalle: obtenerProduccionDetalle(),
    mes: mesActual(),
  });
}

function hojaConEncabezado(filasJson, mes) {
  const encabezado = lineasEncabezadoExport(obtenerParametros(), mes).map((linea) => [linea]);
  const hoja = window.XLSX.utils.aoa_to_sheet(encabezado);
  window.XLSX.utils.sheet_add_json(hoja, filasJson, { origin: `A${encabezado.length + 2}` });
  return hoja;
}

export function exportarSupuestos(liquidacion, mes) {
  if (!window.XLSX) {
    window.alert("No cargó la librería de Excel.");
    return;
  }
  const parametros = obtenerParametros();
  const { filas } = listarCriterios(parametros, liquidacion, { mostrarEscenarios: estaDesbloqueado() });
  const datos = filas.map((f) => ({
    Criterio: f.criterio,
    "Valor vigente": f.valorVigente,
    Fuente: f.fuente,
    Numeral: parametros.criterios?.[f.clave]?.numeral || "",
    "Quién valida": f.quienValida,
    Estado: f.estado,
  }));
  const libro = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(libro, hojaConEncabezado(datos, mes), "Supuestos");
  window.XLSX.writeFile(libro, `supuestos_${mes}.xlsx`);
  avisoBreve(`Excel descargado: supuestos_${mes}.xlsx`);
}

export function exportarPendientes(liquidacion, mes) {
  if (!window.XLSX) {
    window.alert("No cargó la librería de Excel.");
    return;
  }
  const registro = registrarPendientes(liquidacion, obtenerParametros(), {
    mes,
    avisosCarga: obtenerAvisosCarga(),
  });
  const datos = registro.casos.map((c) => ({
    Caso: c.caso,
    Persona: c.persona,
    "Impacto estimado": c.impactoTexto,
    "Quién decide": c.quienDecide,
    Estado: c.estado,
    "Acción sugerida": c.accion,
  }));
  const libro = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(libro, hojaConEncabezado(datos, mes), "Pendientes");
  window.XLSX.writeFile(libro, `pendientes_${mes}.xlsx`);
  avisoBreve(`Excel descargado: pendientes_${mes}.xlsx`);
}

function htmlFilaSupuesto(fila) {
  const estadoClase = fila.validado ? "badge--exito" : "badge--aviso";
  const fuenteClase = fila.fuente.startsWith("Supuesto") || fila.pendienteFuerte ? "badge--aviso" : "badge--neutro";
  const numeralValor = fila.numeralVacio ? "" : (obtenerParametros().criterios?.[fila.clave]?.numeral || "");
  const placeholder = fila.numeralVacio ? "Numeral por confirmar" : "";
  return `<tr data-criterio="${escaparHtml(fila.clave)}">
    <td>${escaparHtml(fila.criterio)}</td>
    <td>${escaparHtml(fila.valorVigente)}</td>
    <td><span class="badge ${fuenteClase}">${escaparHtml(fila.fuente)}</span></td>
    <td>
      <input class="entrada campo-editable" type="text" data-ruta="criterios.${escaparHtml(fila.clave)}.numeral" data-tipo="texto"
        value="${escaparHtml(numeralValor)}" placeholder="${escaparHtml(placeholder || "Numeral")}" aria-label="Numeral de ${escaparHtml(fila.criterio)}">
    </td>
    <td>${escaparHtml(fila.quienValida)}</td>
    <td>
      <select class="entrada campo-editable" data-ruta="criterios.${escaparHtml(fila.clave)}.validado" data-tipo="booleano" aria-label="Estado de ${escaparHtml(fila.criterio)}">
        <option value="false" ${fila.validado ? "" : "selected"}>Pendiente</option>
        <option value="true" ${fila.validado ? "selected" : ""}>Validado</option>
      </select>
      <span class="badge ${estadoClase}">${escaparHtml(fila.estado)}</span>
    </td>
  </tr>`;
}

function htmlSeccionRevision() {
  const parametros = obtenerParametros();
  const mes = mesActual();
  const rev = revisionDelMes(parametros, mes);
  const badge = claseBadgeEstado(rev.estado);
  const etiqueta = etiquetaEstado(rev.estado, parametros);
  const fechaTxt = rev.fecha ? new Date(rev.fecha).toLocaleString("es-CO") : "—";
  return `
    <article class="tarjeta" id="control-revision">
      <div class="titulo-con-accion">
        <div>
          <h2>Estado de la liquidación</h2>
          <p>${escaparHtml(avisoNoEsFirma(parametros))}</p>
        </div>
        <span class="badge ${badge}" id="badge-revision-control" aria-live="polite">${escaparHtml(etiqueta)}</span>
      </div>
      <div class="form-revision">
        <label class="campo-param"><span class="campo-param__etiqueta">Estado</span>
          <select class="entrada campo-editable" id="revision-estado" aria-label="Estado de la liquidación">
            <option value="borrador" ${rev.estado === "borrador" ? "selected" : ""}>Borrador</option>
            <option value="revisado" ${rev.estado === "revisado" ? "selected" : ""}>Revisado</option>
            <option value="aprobado" ${rev.estado === "aprobado" ? "selected" : ""}>Aprobado para pago</option>
          </select>
        </label>
        <label class="campo-param"><span class="campo-param__etiqueta">Revisor</span>
          <input class="entrada campo-editable" type="text" id="revision-revisor" value="${escaparHtml(rev.revisor)}" aria-label="Nombre del revisor" placeholder="Quién revisa">
        </label>
        <label class="campo-param"><span class="campo-param__etiqueta">Fecha</span>
          <input class="entrada" type="text" value="${escaparHtml(fechaTxt)}" readonly aria-label="Fecha del último cambio de estado">
        </label>
        <label class="campo-param campo-param--ancho"><span class="campo-param__etiqueta">Observación</span>
          <input class="entrada campo-editable" type="text" id="revision-observacion" value="${escaparHtml(rev.observacion)}" aria-label="Observación de revisión">
        </label>
      </div>
      <p class="ayuda-campo">Si el estado es Aprobado y cambias un parámetro o recargas archivos, vuelve a Borrador con aviso. Guarda Parámetros para conservar el estado en este navegador.</p>
    </article>`;
}

function htmlSeccionSupuestos(liquidacion) {
  const parametros = obtenerParametros();
  const { etiqueta, filas, sinMargen } = listarCriterios(parametros, liquidacion, {
    mostrarEscenarios: estaDesbloqueado(),
  });
  const detalleSinMargen = sinMargen.porPersona.length
    ? `<details class="control-detalle"><summary>Detalle Edu/AT sin margen (${escaparHtml(String(sinMargen.porPersona.length))} persona(s) · ${escaparHtml(moneda(sinMargen.total))})</summary>
        <ul>${sinMargen.porPersona.map((p) => `<li>${escaparHtml(p.nombre)}: ${escaparHtml(moneda(p.monto))} (${p.facturas} factura(s))</li>`).join("")}</ul>
      </details>`
    : "";
  return `
    <article class="tarjeta" id="control-supuestos">
      <div class="titulo-con-accion">
        <div>
          <h2>Supuestos y criterios</h2>
          <p>${escaparHtml(etiqueta)}</p>
          <p class="ayuda-campo">Los valores salen de Parámetros. Numeral y estado son editables (amarillo).</p>
        </div>
        <button type="button" class="boton" id="btn-exportar-supuestos">Exportar supuestos</button>
      </div>
      ${detalleSinMargen}
      <div class="ranking-scroll">
        <table class="tabla tabla-fija">
          <thead>
            <tr>
              <th>Criterio</th>
              <th>Valor vigente</th>
              <th>Fuente</th>
              <th>Numeral</th>
              <th>Quién valida</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>${filas.map(htmlFilaSupuesto).join("")}</tbody>
        </table>
      </div>
    </article>`;
}

function htmlSeccionPendientes(liquidacion) {
  const parametros = obtenerParametros();
  const registro = registrarPendientes(liquidacion, parametros, {
    mes: mesActual(),
    avisosCarga: obtenerAvisosCarga(),
  });
  const boton = `<button type="button" class="boton" id="btn-exportar-pendientes">Exportar pendientes</button>`;
  if (registro.sinPendientes) {
    return `
      <article class="tarjeta" id="control-pendientes">
        <div class="titulo-con-accion">
          <div>
            <h2>Pendientes y posibles reliquidaciones</h2>
            <p>${escaparHtml(registro.etiqueta)}</p>
          </div>
          ${boton}
        </div>
        <p><span class="badge badge--exito">Sin pendientes para este mes</span></p>
      </article>`;
  }
  const filas = registro.casos.map((c) => `
    <tr>
      <td>${escaparHtml(c.caso)}</td>
      <td>${escaparHtml(c.persona)}</td>
      <td class="dinero">${escaparHtml(c.impactoTexto)}</td>
      <td>${escaparHtml(c.quienDecide)}</td>
      <td><span class="badge badge--aviso">${escaparHtml(c.estado)}</span></td>
      <td>${escaparHtml(c.accion)}</td>
    </tr>`).join("");
  return `
    <article class="tarjeta" id="control-pendientes">
      <div class="titulo-con-accion">
        <div>
          <h2>Pendientes y posibles reliquidaciones</h2>
          <p>${escaparHtml(registro.etiqueta)} · ${registro.casos.length} caso(s). Propuesta de presentación; no cambia el pago oficial.</p>
        </div>
        ${boton}
      </div>
      <div class="ranking-scroll">
        <table class="tabla tabla-fija">
          <thead>
            <tr>
              <th>Caso</th>
              <th>Persona</th>
              <th>Impacto estimado</th>
              <th>Quién decide</th>
              <th>Estado</th>
              <th>Acción sugerida</th>
            </tr>
          </thead>
          <tbody>${filas}</tbody>
        </table>
      </div>
    </article>`;
}

function enlazarEdicion(panel) {
  panel.querySelectorAll("[data-ruta]").forEach((campo) => {
    const aplicar = () => {
      const ruta = campo.dataset.ruta;
      if (!ruta) return;
      let valor = campo.value;
      if (campo.dataset.tipo === "booleano") valor = campo.value === "true";
      actualizarRuta(ruta, valor, { evento: false });
      if (campo.dataset.tipo === "booleano") {
        const badge = campo.parentElement?.querySelector(".badge");
        if (badge) {
          badge.className = `badge ${valor ? "badge--exito" : "badge--aviso"}`;
          badge.textContent = valor ? "Validado" : "Pendiente";
        }
      }
    };
    campo.addEventListener("change", aplicar);
  });
}

function enlazarRevision(panel, liquidacion) {
  const guardar = () => {
    const mes = mesActual();
    const estado = panel.querySelector("#revision-estado")?.value || "borrador";
    const revisor = panel.querySelector("#revision-revisor")?.value || "";
    const observacion = panel.querySelector("#revision-observacion")?.value || "";
    establecerEstado(obtenerParametros(), mes, {
      estado,
      revisor,
      observacion,
      resumenDatos: resumenDatosMes(),
    });
    document.dispatchEvent(new Event("liquidacion-actualizada"));
    avisoBreve(`Estado de revisión: ${etiquetaEstado(estado, obtenerParametros())}`);
  };
  panel.querySelector("#revision-estado")?.addEventListener("change", guardar);
  panel.querySelector("#revision-revisor")?.addEventListener("change", guardar);
  panel.querySelector("#revision-observacion")?.addEventListener("change", guardar);
  panel.querySelector("#btn-exportar-supuestos")?.addEventListener("click", () => exportarSupuestos(liquidacion, mesActual()));
  panel.querySelector("#btn-exportar-pendientes")?.addEventListener("click", () => exportarPendientes(liquidacion, mesActual()));
}

/** Pinta la pestaña Control. liquidacion puede ser null si aún no hay facturación. */
export function pintarControl(liquidacion) {
  const panel = document.querySelector("#panel-control");
  if (!panel) return;
  const etiqueta = obtenerParametros().textosPolitica?.etiquetaSimulacion || "Simulación. No es un pago oficial.";
  if (!liquidacion) {
    panel.innerHTML = `
      <h2 class="titulo-pagina">Control</h2>
      <p>${escaparHtml(etiqueta)}</p>
      ${htmlSeccionRevision()}
      <article class="tarjeta"><p>Carga la facturación del mes para ver supuestos con conteos del equipo.</p>
        <button type="button" class="boton" data-ir-panel="cargar">Ir a Cargar</button>
      </article>`;
    panel.querySelector("[data-ir-panel]")?.addEventListener("click", () => {
      document.dispatchEvent(new CustomEvent("mostrar-panel", { detail: "cargar" }));
    });
    enlazarRevision(panel, null);
    return;
  }
  panel.innerHTML = `
    <div class="titulo-con-accion">
      <div>
        <h2 class="titulo-pagina">Control</h2>
        <p>${escaparHtml(etiqueta)} · Transparencia de supuestos y registro de pendientes. No cambia el pago oficial.</p>
      </div>
    </div>
    <div class="control-secciones">
      ${htmlSeccionRevision()}
      ${htmlSeccionSupuestos(liquidacion)}
      ${htmlSeccionPendientes(liquidacion)}
    </div>`;
  enlazarEdicion(panel);
  enlazarRevision(panel, liquidacion);
}
