// src/utils/logger.js
/**
 * Logger ligero del backend, sin dependencias externas.
 *
 * Objetivos:
 *  - Un formato uniforme para todos los mensajes (fecha, nivel y mensaje).
 *  - Poder silenciar los logs en tests con LOG_LEVEL=error.
 *  - Permitir logs en JSON para producción con LOG_FORMAT=json.
 *
 * Uso:
 *   const logger = require('../utils/logger');
 *   logger.info('Servidor iniciado', { puerto: 3000 });
 *   logger.error('Falló la operación', error);
 *
 * Variables:
 *   LOG_LEVEL  debug | info | warn | error  (por defecto: info)
 *   LOG_FORMAT text | json                 (por defecto: text)
 */

const NIVELES = Object.freeze({
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
});

const NIVEL_POR_DEFECTO = 'info';

/**
 * Devuelve el nivel configurado. Se lee en cada llamada para que los tests
 * puedan cambiarlo sin recargar el módulo.
 *
 * @returns {'debug'|'info'|'warn'|'error'}
 */
function nivelConfigurado() {
  const nivel = String(process.env.LOG_LEVEL || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(NIVELES, nivel)
    ? nivel
    : NIVEL_POR_DEFECTO;
}

/**
 * Indica si un nivel debe imprimirse con la configuración actual.
 *
 * @param {'debug'|'info'|'warn'|'error'} nivel
 * @returns {boolean}
 */
function debeImprimir(nivel) {
  return NIVELES[nivel] >= NIVELES[nivelConfigurado()];
}

/**
 * Convierte un Error en un objeto serializable.
 *
 * @param {Error} error
 * @returns {{name:string, message:string, stack?:string}}
 */
function serializarError(error) {
  const resultado = {
    name: error.name || 'Error',
    message: error.message || String(error),
  };

  // El stack solo se incluye en nivel debug para no llenar los logs normales.
  if (nivelConfigurado() === 'debug' && error.stack) {
    resultado.stack = error.stack;
  }

  return resultado;
}

/**
 * Normaliza los metadatos para que JSON.stringify no falle con referencias
 * circulares ni con objetos de Firestore.
 *
 * @param {*} meta
 * @returns {*}
 */
function normalizarMeta(meta) {
  if (meta instanceof Error) return serializarError(meta);

  try {
    // structuredClone falla con funciones/circulares; JSON también. Se usa
    // JSON como validación rápida y se devuelve el valor original si funciona.
    JSON.stringify(meta);
    return meta;
  } catch (error) {
    return String(meta);
  }
}

/**
 * Escribe una entrada de log.
 *
 * @param {'debug'|'info'|'warn'|'error'} nivel
 * @param {*} mensaje
 * @param {*} [meta]
 */
function escribir(nivel, mensaje, meta) {
  if (!debeImprimir(nivel)) return;

  const entrada = {
    timestamp: new Date().toISOString(),
    level: nivel,
    message: String(mensaje),
  };

  if (meta !== undefined) {
    entrada.meta = normalizarMeta(meta);
  }

  const escribirEnConsola = nivel === 'info' || nivel === 'debug' ? 'log' : 'error';

  if (String(process.env.LOG_FORMAT || '').trim().toLowerCase() === 'json') {
    console[escribirEnConsola](JSON.stringify(entrada));
    return;
  }

  let linea = `[${entrada.timestamp}] ${nivel.toUpperCase()} ${entrada.message}`;

  if (entrada.meta !== undefined) {
    const metaTexto =
      typeof entrada.meta === 'string'
        ? entrada.meta
        : JSON.stringify(entrada.meta);
    linea += ` ${metaTexto}`;
  }

  console[escribirEnConsola](linea);
}

const logger = {
  debug: (mensaje, meta) => escribir('debug', mensaje, meta),
  info: (mensaje, meta) => escribir('info', mensaje, meta),
  warn: (mensaje, meta) => escribir('warn', mensaje, meta),
  error: (mensaje, meta) => escribir('error', mensaje, meta),
};

module.exports = logger;
module.exports.NIVELES = NIVELES;
module.exports.nivelConfigurado = nivelConfigurado;
module.exports.debeImprimir = debeImprimir;
