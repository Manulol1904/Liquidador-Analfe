/**
 * Candado de la pestaña «Comparación de escenarios».
 * Aquí NO va la clave: solo la sal y el hash PBKDF2-SHA-256 que genera
 *   node herramientas/clave_escenarios.mjs
 * Vacío = la pestaña dice «no configurado» y no se puede abrir.
 * Es un candado de interfaz, no un cifrado: quien tenga el HTML y los archivos del mes puede calcular lo mismo.
 * No va en los parámetros guardados ni en el JSON exportable, para que importar un JSON no cambie el candado.
 */
export const CANDADO_ESCENARIOS = {
  algoritmo: "PBKDF2-SHA-256",
  iteraciones: 600000,
  sal: "idxWUE1vc0bCJUEf2GhfyA==",
  hash: "TPE4xmh2mdAwWQatdeLea7g/YuGCs1iejXaTbK/ytx4=",
};
