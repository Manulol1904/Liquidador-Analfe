/**
 * Cuentas 27 / anticipos 27209 en esquema anterior:
 * entran al total de producción y a la base de comisión (mismo valor).
 */
import { produccionAnterior, produccionTotalMes, comisionAnteriorTramos, esCuentaAnticipo } from "../js/calculos.js";

const mes = "2026-10";
const fecha = new Date(2026, 9, 15);
const parametros = { anticipos: { prefijoCuenta: "27209" }, clasificacion: [{ producto: "btl", cuentasPrefijo: ["41702"] }] };
const reglas = {
  minimo: 0.8,
  tasaBajoMinimo: 0,
  tramos: [
    { hasta: 0.9, tasa: 0.05 },
    { hasta: 1, tasa: 0.07 },
    { hasta: null, tasa: 0.09 },
  ],
};

function fila(extra = {}) {
  return {
    elegida: true,
    hoja: "Facturacion",
    asesor: "Nombre14 Nombre44",
    fecha,
    base: 1000,
    cuenta: "41600511",
    estado: "CANCELADA",
    ...extra,
  };
}

const comercial = { nombre: "Nombre14 Nombre44", nombreFacturacion: "Nombre14 Nombre44" };
const filas = [
  fila({ factura: "A", base: 100, cuenta: "41600511" }),
  fila({ factura: "B", base: 40, cuenta: "27209001" }),
  fila({ factura: "C", base: 10, elegida: false, hoja: "Misión" }),
];

const assert = (nombre, ok) => {
  if (!ok) throw new Error(`${nombre}`);
  console.log("OK ", nombre);
};

assert("esCuentaAnticipo 27209", esCuentaAnticipo("27209001 Ant. bolos", parametros) === true);
assert("esCuentaAnticipo edu", esCuentaAnticipo("41600511", parametros) === false);

const anterior = produccionAnterior(filas, comercial, mes, parametros);
assert("producción incluye anticipo", anterior.produccion === 140);
assert("comisión usa el mismo total", anterior.produccionSinAnticipos === 140);
assert("lista incluye anticipo", anterior.lineas.some((f) => f.factura === "B"));

// Meta 100 → cumplimiento 140% → tramo 9 %. Comisión = 140 × 9 % = 12,6.
const calculo = comisionAnteriorTramos(100, anterior.produccion, reglas, anterior.produccion);
assert("cumplimiento con anticipos", calculo.cumplimiento === 1.4);
assert("tasa del tramo por cumplimiento", calculo.tasa === 0.09);
assert("comisión sobre valor total", calculo.comision === 12.6);

const total = produccionTotalMes(filas, mes, parametros);
assert("director: base = total con anticipo", total.base === 140);
assert("director: baseConAnticipos igual", total.baseConAnticipos === 140);

console.log("anticipos_produccion.test.mjs: listo");
