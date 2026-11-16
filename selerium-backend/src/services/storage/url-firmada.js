// src/services/storage/url-firmada.js
/**
 * URLs firmadas para la descarga de archivos internos.
 *
 * El navegador no puede enviar el header Authorization al abrir un enlace
 * normal (<a href>, <img>, <video>). Para no exponer los archivos de /files
 * al público, la API devuelve una URL con:
 *
 *   ?exp=<segundos epoch>&sig=<HMAC-SHA256 de "ruta\nexp">
 *
 * Ventajas:
 *  - El JWT nunca viaja en la URL (no queda en historial, logs ni Referer).
 *  - El backend no consulta Firestore en cada descarga.
 *  - La URL caduca sola; si expira, el frontend vuelve a pedir el recurso
 *    al endpoint correspondiente y recibe una URL nueva.
 *
 * El control de QUIÉN puede ver el archivo se aplica en los endpoints de
 * tareas y biblioteca antes de firmar la URL (rol, propietario, inscripción).
 */

const crypto = require('crypto');
const config = require('../../config/storage.config');
const logger = require('../../utils/logger');

const PARAM_EXP = 'exp';
const PARAM_SIG = 'sig';

/**
 * Devuelve el secreto usado para firmar. Si no hay uno dedicado, se usa el
 * mismo JWT_SECRET para no añadir configuración obligatoria en desarrollo.
 *
 * @returns {string}
 */
function obtenerSecreto() {
  const secreto = config.filesSigningSecret;

  if (!secreto || secreto.length < 32) {
    throw new Error(
      'FILES_SIGNING_SECRET (o JWT_SECRET) debe tener al menos 32 caracteres para firmar URLs.'
    );
  }

  return secreto;
}

/**
 * Normaliza una ruta relativa de almacenamiento y rechaza rutas peligrosas.
 * No decodifica percent-encoding: el middleware decodifica la URL antes.
 *
 * @param {string} storagePath Ruta relativa (ej. "tareas/123/archivo.pdf").
 * @returns {string} Ruta canónica sin "/" inicial.
 */
function normalizarRuta(storagePath) {
  const ruta = String(storagePath || '')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '');

  if (!ruta || ruta.includes('\0')) {
    throw new Error('Ruta de almacenamiento inválida.');
  }

  const segmentos = ruta.split('/');

  if (segmentos.some((segmento) => !segmento || segmento === '.' || segmento === '..')) {
    throw new Error('Ruta de almacenamiento inválida.');
  }

  return segmentos.join('/');
}

/**
 * Calcula la firma HMAC de una ruta y una expiración.
 *
 * @param {string} ruta Ruta canónica.
 * @param {number} exp  Expiración en segundos epoch.
 * @returns {Buffer} Firma binaria.
 */
function calcularFirma(ruta, exp) {
  return crypto
    .createHmac('sha256', obtenerSecreto())
    .update(`${ruta}\n${exp}`)
    .digest();
}

/**
 * Firma una ruta de almacenamiento.
 *
 * @param {string} storagePath Ruta relativa.
 * @param {{expiraEn?: number}} [opciones]
 *   expiraEn: expiración epoch en segundos. Se usa en pruebas; por defecto
 *   se calcula con FILES_URL_TTL_SECONDS.
 * @returns {{storagePath: string, exp: number, sig: string}}
 */
function firmarRuta(storagePath, { expiraEn } = {}) {
  const ruta = normalizarRuta(storagePath);
  const ahora = Math.floor(Date.now() / 1000);
  const exp = Number.isInteger(expiraEn) ? expiraEn : ahora + config.filesUrlTtlSeconds;

  const sig = calcularFirma(ruta, exp).toString('base64url');

  return { storagePath: ruta, exp, sig };
}

/**
 * Verifica que una firma sea válida y que no haya expirado.
 *
 * @param {string} storagePath Ruta relativa recibida en la URL.
 * @param {string|number} exp  Expiración epoch recibida.
 * @param {string} sig         Firma recibida (base64url).
 * @returns {boolean}
 */
function verificarFirma(storagePath, exp, sig) {
  let ruta;

  try {
    ruta = normalizarRuta(storagePath);
  } catch (error) {
    return false;
  }

  if (
    String(exp).length > 20 ||
    typeof sig !== 'string' ||
    sig.length > 128 ||
    !/^\d+$/.test(String(exp)) ||
    !/^[A-Za-z0-9_-]+$/.test(sig)
  ) {
    return false;
  }

  const expNum = Number.parseInt(exp, 10);
  const ahora = Math.floor(Date.now() / 1000);

  if (expNum <= ahora) return false;

  const esperada = calcularFirma(ruta, expNum);
  const recibida = Buffer.from(sig, 'base64url');

  if (recibida.length !== esperada.length) return false;

  return crypto.timingSafeEqual(recibida, esperada);
}

/**
 * Construye la URL HTTP firmada de un archivo.
 *
 * @param {string} storagePath Ruta relativa devuelta por storage.save().
 * @param {string} [baseUrl]   Base pública (por defecto FILES_BASE_URL).
 * @param {{expiraEn?: number}} [opciones]
 * @returns {string}
 */
function construirUrlFirmada(storagePath, baseUrl = config.filesBaseUrl, opciones = {}) {
  const { storagePath: ruta, exp, sig } = firmarRuta(storagePath, opciones);

  const rutaCodificada = ruta
    .split('/')
    .map((segmento) => encodeURIComponent(segmento))
    .join('/');

  const base = String(baseUrl).replace(/\/+$/, '');

  return `${base}/${rutaCodificada}?${PARAM_EXP}=${exp}&${PARAM_SIG}=${encodeURIComponent(sig)}`;
}

/**
 * Devuelve la URL de descarga de un documento de Firestore.
 *
 * - Si tiene storagePath, genera una URL firmada nueva.
 * - Si es un enlace externo (biblioteca), conserva su fileUrl.
 *
 * @param {{storagePath?: string, fileUrl?: string}} registro
 * @returns {string|null}
 */
function urlDeArchivo(registro = {}) {
  if (!registro.storagePath) return registro.fileUrl || null;

  try {
    return construirUrlFirmada(registro.storagePath);
  } catch (error) {
    // Un documento antiguo con una ruta inválida no debe romper un listado.
    logger.warn(
      `[FILES] No se pudo firmar la URL de "${registro.storagePath}": ${error.message}`
    );
    return null;
  }
}

module.exports = {
  firmarRuta,
  verificarFirma,
  construirUrlFirmada,
  urlDeArchivo,
};
