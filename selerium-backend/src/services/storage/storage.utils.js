// src/services/storage/storage.utils.js
/**
 * Utilidades compartidas por los drivers de almacenamiento.
 *
 * Su objetivo es que el nombre y la ruta de un archivo sean seguros antes de
 * tocar el disco o enviarlos por FTP: sin acentos, sin espacios, sin "../"
 * y con una longitud razonable. Esto evita path traversal y nombres rotos.
 */

const path = require('path');

/**
 * Limpia un segmento de ruta (nombre de carpeta o de archivo).
 * - Quita acentos (normalización NFD + eliminación de diacríticos).
 * - Reemplaza cualquier carácter no permitido por "_".
 * - Evita segmentos vacíos o compuestos solo por puntos/guiones.
 *
 * @param {string} valor    Texto a limpiar.
 * @param {string} defecto  Valor a usar si el resultado queda vacío.
 * @returns {string}
 */
function sanearSegmento(valor, defecto = 'archivo') {
  const normalizado = String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, ''); // elimina tildes y diéresis

  const limpio = normalizado
    .replace(/[^a-zA-Z0-9._-]+/g, '_') // solo letras, números, punto, guion y guion bajo
    .replace(/_{2,}/g, '_')            // evita guiones bajos repetidos
    .replace(/^[._-]+|[._-]+$/g, '');  // quita puntos/guiones al inicio y al final

  return limpio || defecto;
}

/**
 * Sanea el nombre de un archivo conservando su extensión.
 * Ejemplo: "Ensayo de Álgebra (final).PDF" -> "Ensayo_de_Algebra_final.PDF"
 *
 * @param {string} nombre Nombre original enviado por el navegador.
 * @returns {string}
 */
function sanearNombreArchivo(nombre) {
  // path.basename elimina cualquier componente de ruta ("../../etc/passwd").
  const base = path.basename(String(nombre || 'archivo'));

  // Separa extensión y nombre, y limita ambos para evitar nombres gigantes.
  const extension = path.extname(base).slice(0, 15);
  const sinExtension = base.slice(0, base.length - extension.length);

  const nombreSeguro = sanearSegmento(sinExtension, 'archivo').slice(0, 80);
  const extensionSegura = extension.replace(/[^a-zA-Z0-9.]/g, '').slice(0, 15);

  return `${nombreSeguro}${extensionSegura}`;
}

/**
 * Construye la ruta relativa final de un archivo.
 *
 * Formato: "<carpeta>/<timestamp>_<nombreSaneado>"
 * Ejemplo: "tareas/abc123/1730000000000_ensayo.pdf"
 *
 * El timestamp evita que dos alumnos sobrescriban un archivo con el mismo nombre.
 *
 * @param {string} folder   Carpeta lógica (puede contener subcarpetas con "/").
 * @param {string} fileName Nombre original del archivo.
 * @returns {string} Ruta relativa con separadores "/".
 */
function construirRutaRelativa(folder, fileName) {
  // Cada segmento de la carpeta se sanea por separado para evitar "..".
  const segmentos = String(folder || '')
    .split('/')
    .filter(Boolean)
    .map((segmento) => sanearSegmento(segmento, 'general'));

  const nombreSeguro = sanearNombreArchivo(fileName);
  const nombreFinal = `${Date.now()}_${nombreSeguro}`;

  return [...segmentos, nombreFinal].join('/');
}

/**
 * Construye la URL HTTP pública de un archivo.
 * Codifica cada segmento para que espacios o caracteres especiales no rompan la URL.
 *
 * @param {string} baseUrl     URL base configurada (sin "/" final).
 * @param {string} storagePath Ruta relativa devuelta por save().
 * @returns {string}
 */
function construirUrl(baseUrl, storagePath) {
  const rutaCodificada = storagePath
    .split('/')
    .map((segmento) => encodeURIComponent(segmento))
    .join('/');

  return `${baseUrl}/${rutaCodificada}`;
}

module.exports = {
  sanearSegmento,
  sanearNombreArchivo,
  construirRutaRelativa,
  construirUrl,
};
