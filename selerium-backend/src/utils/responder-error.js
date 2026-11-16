// src/utils/responder-error.js
/**
 * Convierte errores de los servicios/controladores en respuestas JSON.
 *
 * - ApiError: se respeta su status y mensaje (errores esperados de negocio).
 * - Cualquier otro error: se registra en consola y se responde 500 sin
 *   exponer detalles internos al cliente.
 */

const { ApiError } = require('./api-error');
const logger = require('./logger');

/**
 * @param {import('express').Response} res
 * @param {Error} error
 * @param {string} contexto Texto para identificar el error en los logs.
 * @returns {import('express').Response}
 */
function responderError(res, error, contexto) {
  if (error instanceof ApiError) {
    return res.status(error.status).json({
      success: false,
      message: error.message,
      code: error.code,
    });
  }

  logger.error(contexto, error);

  return res.status(500).json({
    success: false,
    message: 'Error interno del servidor.',
  });
}

module.exports = { responderError };
