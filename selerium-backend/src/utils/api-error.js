// src/utils/api-error.js
/**
 * Error de aplicación con un código HTTP asociado.
 *
 * Los servicios lanzan ApiError cuando detectan un problema de negocio
 * (datos inválidos, permisos, recurso inexistente). Los controladores lo
 * convierten en una respuesta JSON uniforme.
 */

class ApiError extends Error {
  /**
   * @param {number} status Código HTTP que se devolverá al cliente.
   * @param {string} message Mensaje legible para el usuario.
   * @param {string} [code] Código interno corto para que el frontend distinga casos.
   */
  constructor(status, message, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

module.exports = { ApiError };
