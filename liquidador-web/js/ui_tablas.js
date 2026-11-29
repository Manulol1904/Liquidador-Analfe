/**
 * Solo presentación (v24): marca como numéricas las columnas de tabla cuyas celdas son cifras
 * ($, %, puntos), para alinearlas a la derecha junto con su encabezado (clase «es-num»).
 * No lee ni cambia ningún cálculo; solo agrega una clase CSS. Simulación. No es un pago oficial.
 */
const CIFRA = /^[−–-]?\s*\$?\s*[−–-]?\s*\d[\d.,]*\s*(%|pts|pp)?(\s+de\s+\d[\d.,]*)?$/;
const MAYORIA = 0.6;

function textoCelda(celda) {
  return (celda.textContent || "").replace(/\s+/g, " ").trim();
}

function marcarTabla(tabla) {
  const cuerpo = [...tabla.tBodies].flatMap((tb) => [...tb.rows]);
  if (!cuerpo.length) return;
  const columnas = Math.max(...cuerpo.map((fila) => fila.cells.length));
  const filasCompletas = cuerpo.filter((fila) => fila.cells.length === columnas);
  for (let c = 0; c < columnas; c += 1) {
    const celdas = filasCompletas.map((fila) => fila.cells[c]).filter(Boolean);
    const conTexto = celdas.filter((celda) => textoCelda(celda) && textoCelda(celda) !== "—");
    if (!conTexto.length || c === 0) continue;
    const cifras = conTexto.filter((celda) => CIFRA.test(textoCelda(celda)));
    if (cifras.length / conTexto.length < MAYORIA) continue;
    celdas.forEach((celda) => celda.classList.add("es-num"));
    const cabeza = tabla.tHead?.rows[tabla.tHead.rows.length - 1];
    if (cabeza && cabeza.cells.length === columnas) cabeza.cells[c]?.classList.add("es-num");
    const pie = tabla.tFoot?.rows[0];
    if (pie && pie.cells.length === columnas) pie.cells[c]?.classList.add("es-num");
  }
}

let pendiente = false;
function revisar() {
  pendiente = false;
  document.querySelectorAll("main table").forEach(marcarTabla);
}

export function iniciarUiTablas() {
  const observador = new MutationObserver(() => {
    if (pendiente) return;
    pendiente = true;
    requestAnimationFrame(revisar);
  });
  const raiz = document.querySelector("main");
  if (raiz) observador.observe(raiz, { childList: true, subtree: true });
  revisar();
}
