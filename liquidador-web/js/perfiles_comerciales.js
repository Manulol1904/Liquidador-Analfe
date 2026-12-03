/**
 * Perfiles de compensación de comerciales (PCV-COM-001).
 * Fuente operativa: privado/perfiles_comerciales.json (no se versiona).
 * Plantilla: config/perfiles_comerciales.example.json (C1..C7 inventados).
 *
 * Formato: { version, topeVariable, perfiles:[{ id, nombre, tipo_base, basico, imr?, valor_referencia?, fijo?, … }] }
 * tipo_base: "IMR" | "VALOR_REF"
 * Si fijo=true: se usan objetivo_100, oportunidad, variable_maxima, ingreso_maximo del JSON.
 * Si no: Objetivo 100 = base; Oportunidad = Objetivo 100 − Básico;
 *        Variable máxima = ROUND(Oportunidad × tope); Ingreso máximo = Básico + Variable máxima.
 */
import { obtenerParametros } from "./parametros.js";
import { empaquetado } from "./recursos.js";

const RUTA = "privado/perfiles_comerciales.json";

let estadoPerfiles = { origen: null, aplicados: 0, avisos: [] };
/** @type {Map<string, object>} */
const porClave = new Map();
let topeVariableArchivo = null;

const clave = (texto) => String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));

export function estadoDePerfiles() {
  return estadoPerfiles;
}

export function calcularPerfilDesdeFuente(fuente, topeVariable = 1.2) {
  if (!fuente || typeof fuente !== "object") return null;
  const basico = num(fuente.basico);
  const tipoBase = String(fuente.tipo_base || "IMR").toUpperCase() === "VALOR_REF" ? "VALOR_REF" : "IMR";
  const tope = Number.isFinite(Number(topeVariable)) && Number(topeVariable) > 0 ? Number(topeVariable) : 1.2;

  if (fuente.fijo === true) {
    return {
      id: fuente.id || null,
      nombre: fuente.nombre || null,
      tipo_base: tipoBase,
      fijo: true,
      basico,
      imr: num(fuente.imr),
      valor_referencia: num(fuente.valor_referencia),
      base_aplicada: tipoBase === "VALOR_REF" ? num(fuente.valor_referencia) : (num(fuente.objetivo_100) ?? num(fuente.imr)),
      etiqueta_base: tipoBase === "VALOR_REF" ? "Ingreso mensual objetivo (Mediana mercado)" : "IMR",
      objetivo_100: num(fuente.objetivo_100),
      oportunidad: num(fuente.oportunidad),
      variable_maxima: num(fuente.variable_maxima),
      ingreso_maximo: num(fuente.ingreso_maximo),
    };
  }

  const base = tipoBase === "VALOR_REF" ? num(fuente.valor_referencia) : num(fuente.imr);
  const objetivo100 = base;
  const oportunidad = basico === null || objetivo100 === null ? null : objetivo100 - basico;
  const variableMaxima = oportunidad === null ? null : Math.round(oportunidad * tope);
  const ingresoMaximo = basico === null || variableMaxima === null ? null : basico + variableMaxima;

  return {
    id: fuente.id || null,
    nombre: fuente.nombre || null,
    tipo_base: tipoBase,
    fijo: false,
    basico,
    imr: num(fuente.imr),
    valor_referencia: num(fuente.valor_referencia),
    base_aplicada: base,
    etiqueta_base: tipoBase === "VALOR_REF" ? "Ingreso mensual objetivo (Mediana mercado)" : "IMR",
    objetivo_100: objetivo100,
    oportunidad,
    variable_maxima: variableMaxima,
    ingreso_maximo: ingresoMaximo,
  };
}

function topeEfectivo() {
  if (Number.isFinite(Number(topeVariableArchivo)) && Number(topeVariableArchivo) > 0) return Number(topeVariableArchivo);
  const p = obtenerParametros();
  const tope = Number(p?.curva?.tope ?? p?.topeIndicador);
  return Number.isFinite(tope) && tope > 0 ? tope : 1.2;
}

/** Perfil resuelto para un comercial (mapa cargado o campos ya aplicados en la persona). */
export function resolverPerfil(comercial) {
  if (!comercial) return null;
  const delMapa = porClave.get(clave(comercial.nombre))
    || porClave.get(clave(comercial.nombreFacturacion))
    || porClave.get(clave(comercial.id));
  if (delMapa) return calcularPerfilDesdeFuente(delMapa, topeEfectivo());

  if (comercial.tipo_base || comercial.perfilCompensacion) {
    const fuente = comercial.perfilCompensacion || {
      id: comercial.id,
      nombre: comercial.nombre,
      tipo_base: comercial.tipo_base || "IMR",
      fijo: comercial.perfilFijo === true,
      basico: comercial.basico,
      imr: comercial.imr ?? comercial.perfilImr,
      valor_referencia: comercial.valor_referencia ?? comercial.referenciaMercado?.valor,
      objetivo_100: comercial.objetivo_100,
      oportunidad: comercial.oportunidad,
      variable_maxima: comercial.variable_maxima,
      ingreso_maximo: comercial.ingreso_maximo,
    };
    return calcularPerfilDesdeFuente(fuente, topeEfectivo());
  }
  return null;
}

/** Aplica el JSON de perfiles a parametros.comerciales (básico, oportunidad, tipo_base). */
export function aplicarPerfiles(datos, origen = "archivo") {
  const lista = Array.isArray(datos?.perfiles) ? datos.perfiles : Array.isArray(datos) ? datos : null;
  if (!lista) throw new Error("El archivo de perfiles no trae la lista «perfiles».");

  topeVariableArchivo = num(datos?.topeVariable);
  porClave.clear();
  const avisos = [];
  let aplicados = 0;
  const tope = topeEfectivo();
  const p = obtenerParametros();

  for (const item of lista) {
    if (!item?.nombre && !item?.id) continue;
    const resuelto = calcularPerfilDesdeFuente(item, tope);
    if (item.nombre) porClave.set(clave(item.nombre), item);
    if (item.id) porClave.set(clave(item.id), item);

    const persona = (p.comerciales || []).find((c) => [c.nombre, c.nombreFacturacion, c.id]
      .some((n) => n && (clave(n) === clave(item.nombre) || clave(n) === clave(item.id))));
    if (!persona) {
      avisos.push(`Perfil «${item.nombre || item.id}» no está en los parámetros; quedó en el mapa para la ficha.`);
      aplicados += 1;
      continue;
    }
    persona.tipo_base = resuelto.tipo_base;
    persona.perfilFijo = resuelto.fijo === true;
    if (resuelto.basico !== null) persona.basico = resuelto.basico;
    if (resuelto.oportunidad !== null) persona.oportunidad = resuelto.oportunidad;
    persona.objetivo_100 = resuelto.objetivo_100;
    persona.variable_maxima = resuelto.variable_maxima;
    persona.ingreso_maximo = resuelto.ingreso_maximo;
    persona.perfilImr = resuelto.imr;
    if (resuelto.tipo_base === "VALOR_REF" && resuelto.valor_referencia !== null) {
      persona.valor_referencia = resuelto.valor_referencia;
      persona.referenciaMercado = {
        ...(persona.referenciaMercado || {}),
        tipo: persona.referenciaMercado?.tipo || "Q2",
        nombre: persona.referenciaMercado?.nombre || "Mediana de mercado",
        valor: resuelto.valor_referencia,
      };
    }
    persona.perfilCompensacion = item;
    aplicados += 1;
  }

  estadoPerfiles = { origen, aplicados, avisos };
  document.dispatchEvent(new Event("liquidacion-actualizada"));
  return estadoPerfiles;
}

/** Con Live Server lee privado/perfiles_comerciales.json si existe. */
export async function cargarPerfilesLocales() {
  if (empaquetado()) return null;
  try {
    const respuesta = await fetch(RUTA, { cache: "no-store" });
    if (!respuesta.ok) return null;
    return aplicarPerfiles(await respuesta.json(), RUTA);
  } catch {
    return null;
  }
}

export async function cargarPerfilesDeArchivo(archivo) {
  const texto = await archivo.text();
  return aplicarPerfiles(JSON.parse(texto), archivo.name);
}
