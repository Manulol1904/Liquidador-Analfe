/**
 * Arranque, riel de pasos y barra superior.
 * La pestaña de parámetros se llena desde parametros.js.
 */

import { iniciarCarga, obtenerEventos, obtenerFacturacion, obtenerProduccionDetalle } from "./carga.js";
import { iniciarFormularioParametros, obtenerParametros } from "./parametros.js";
import { cargarEncabezadosLocales } from "./encabezados.js";
import { cargarPerfilesLocales } from "./perfiles_comerciales.js";
import { pintarVistas } from "./vistas.js?v=20261123h";
import { iniciarUiTablas } from "./ui_tablas.js";
import {
  claseBadgeEstado,
  etiquetaEstado,
  resumenDatosParaHuella,
  sincronizarRevisionMes,
} from "./revision.js";
import { avisoBreve } from "./utilidades.js";

const pasos = [...document.querySelectorAll(".riel__paso")];
const HASH = {
  cargar: "cargar",
  parametros: "parametros",
  equipo: "equipo",
  detalle: "ficha",
  btl: "btl",
  director: "director",
  control: "control",
  exportar: "exportar",
  escenarios: "escenarios",
};
const DESDE_HASH = Object.fromEntries(Object.entries(HASH).map(([panel, hash]) => [hash, panel]));
const REQUIERE_FACTURACION = new Set(["equipo", "detalle", "btl", "director", "control", "exportar", "escenarios"]);

function hayFacturacion() {
  return obtenerFacturacion().length > 0;
}

export function mostrarPanel(id, opciones = {}) {
  if (REQUIERE_FACTURACION.has(id) && !hayFacturacion()) return;
  document.querySelectorAll(".panel").forEach((panel) => {
    const visible = panel.id === `panel-${id}`;
    panel.hidden = !visible;
    panel.classList.toggle("activo", visible);
  });
  pasos.forEach((paso) => {
    const activo = paso.dataset.panel === id;
    paso.classList.toggle("activa", activo);
    if (activo) paso.setAttribute("aria-current", "page");
    else paso.removeAttribute("aria-current");
  });
  const hash = HASH[id] || id;
  if (location.hash !== `#${hash}`) history.replaceState(null, "", `#${hash}`);
  sessionStorage.setItem("analfe-pestana", id);
  if (opciones.foco) document.getElementById("contenido")?.focus({ preventScroll: true });
}

function actualizarPasos() {
  const facturas = hayFacturacion();
  const eventos = obtenerEventos().length > 0;
  const pesos = obtenerParametros().pesos;
  const suma = pesos.ventas + pesos.baseSocial + pesos.serfiscal + pesos.innovacion + pesos.satisfaccion;
  const parametrosListos = suma === 100;
  pasos.forEach((paso) => {
    const id = paso.dataset.panel;
    const circulo = paso.querySelector(".riel__circulo");
    const punto = paso.querySelector(".riel__punto");
    const numero = String(pasos.indexOf(paso) + 1);
    let estado = "";
    if (id === "cargar") estado = facturas && eventos ? "listo" : "pendiente";
    if (id === "parametros") estado = parametrosListos ? "listo" : "pendiente";
    paso.dataset.estado = estado;
    paso.classList.toggle("riel__paso--listo", estado === "listo");
    if (circulo) circulo.textContent = estado === "listo" ? "✓" : numero;
    if (punto) punto.hidden = estado !== "pendiente";
    const apagada = REQUIERE_FACTURACION.has(id) && !facturas;
    paso.setAttribute("aria-disabled", apagada ? "true" : "false");
    paso.title = apagada ? "Primero carga la facturación" : "";
  });
  const activa = pasos.find((paso) => paso.getAttribute("aria-current") === "page");
  if (activa && activa.getAttribute("aria-disabled") === "true") mostrarPanel("cargar");
}

pasos.forEach((paso) => {
  paso.addEventListener("click", (evento) => {
    evento.preventDefault();
    if (paso.getAttribute("aria-disabled") === "true") return;
    mostrarPanel(paso.dataset.panel, { foco: true });
  });
});

document.querySelector(".riel").addEventListener("keydown", (evento) => {
  if (evento.key !== "ArrowDown" && evento.key !== "ArrowUp") return;
  const actual = evento.target.closest(".riel__paso");
  if (!actual) return;
  const habilitados = pasos.filter((paso) => paso.getAttribute("aria-disabled") !== "true");
  const indice = habilitados.indexOf(actual);
  if (indice < 0) return;
  evento.preventDefault();
  const delta = evento.key === "ArrowDown" ? 1 : -1;
  habilitados[(indice + delta + habilitados.length) % habilitados.length].focus();
});

document.addEventListener("mostrar-panel", (evento) => mostrarPanel(evento.detail, { foco: true }));

function aplicarRiel(modo) {
  document.documentElement.dataset.riel = modo;
  localStorage.setItem("analfe-riel", modo);
  const boton = document.querySelector("#plegar-riel");
  const expandido = modo === "expandido";
  boton.textContent = expandido ? "«" : "»";
  boton.setAttribute("aria-label", expandido ? "Contraer el menú" : "Expandir el menú");
}

document.querySelector("#plegar-riel").addEventListener("click", () => {
  aplicarRiel(document.documentElement.dataset.riel === "expandido" ? "colapsado" : "expandido");
});
aplicarRiel(document.documentElement.dataset.riel === "expandido" ? "expandido" : "colapsado");

function aplicarDensidad(modo) {
  document.documentElement.dataset.densidad = modo;
  localStorage.setItem("analfe-densidad", modo);
  const boton = document.querySelector("#btn-densidad");
  const comodo = modo === "comodo";
  boton.textContent = comodo ? "Cómodo" : "Compacto";
  boton.setAttribute("aria-label", comodo ? "Densidad cómoda. Cambiar a compacto" : "Densidad compacta. Cambiar a cómodo");
}

document.querySelector("#btn-densidad").addEventListener("click", () => {
  aplicarDensidad(document.documentElement.dataset.densidad === "compacto" ? "comodo" : "compacto");
});
aplicarDensidad(document.documentElement.dataset.densidad === "comodo" ? "comodo" : "compacto");

function llenarMeses() {
  const select = document.querySelector("#mes-carga");
  if (!select) return;
  const parametros = obtenerParametros();
  const periodo = parametros.periodo || {};
  const meses = Array.isArray(periodo.meses) && periodo.meses.length ? periodo.meses : [parametros.transicion?.inicio || parametros.transicion?.desde].filter(Boolean);
  const nombres = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  const actual = select.value || meses[0] || "";
  const opciones = meses.map((valor) => {
    const [anio, mes] = String(valor).split("-").map(Number);
    return `<option value="${valor}">${nombres[(mes || 1) - 1]} ${anio || ""}</option>`;
  });
  const firma = opciones.join("");
  if (select.dataset.meses === firma) return;
  select.dataset.meses = firma;
  select.innerHTML = firma;
  if ([...select.options].some((opcion) => opcion.value === actual)) select.value = actual;
}

function mesBarra() {
  return document.querySelector("#mes-carga")?.value || obtenerParametros().periodo?.meses?.[0] || "";
}

function pintarBadgeRevision() {
  const badge = document.querySelector("#badge-revision");
  if (!badge) return;
  const mes = mesBarra();
  const parametros = obtenerParametros();
  const resumen = resumenDatosParaHuella({
    filas: obtenerFacturacion(),
    eventos: obtenerEventos(),
    filasProduccionDetalle: obtenerProduccionDetalle(),
    mes,
  });
  const { degradado, motivo, revision } = sincronizarRevisionMes(mes, resumen);
  if (degradado && motivo) avisoBreve(motivo, "aviso");
  const etiqueta = etiquetaEstado(revision.estado, parametros);
  badge.textContent = etiqueta;
  badge.className = `badge ${claseBadgeEstado(revision.estado)} badge-revision`;
  badge.title = revision.revisor
    ? `Estado: ${etiqueta} · Revisor: ${revision.revisor}`
    : "Estado de la liquidación · abrir Control";
  badge.setAttribute("aria-label", `Estado de revisión: ${etiqueta}. Abrir Control`);
}

document.querySelector("#badge-revision")?.addEventListener("click", () => {
  mostrarPanel("control", { foco: true });
});

llenarMeses();
iniciarCarga(document.querySelector("#panel-cargar"));
iniciarFormularioParametros(document.querySelector("#panel-parametros"));
pintarBadgeRevision();
pintarVistas();
actualizarPasos();
iniciarUiTablas();
document.addEventListener("liquidacion-actualizada", () => {
  llenarMeses();
  pintarBadgeRevision();
  pintarVistas();
  actualizarPasos();
});
document.querySelector("#mes-carga")?.addEventListener("change", () => {
  pintarBadgeRevision();
  document.dispatchEvent(new Event("liquidacion-actualizada"));
});
// Encabezados (datos personales locales). Con Live Server se leen de datos/encabezados_comerciales.json; si no, botón en Cargar.
cargarEncabezadosLocales();
// Perfiles de compensación (privado/perfiles_comerciales.json). Plantilla: config/perfiles_comerciales.example.json.
cargarPerfilesLocales();

const guardada = DESDE_HASH[location.hash.slice(1)] || sessionStorage.getItem("analfe-pestana") || "cargar";
mostrarPanel(REQUIERE_FACTURACION.has(guardada) && !hayFacturacion() ? "cargar" : guardada);