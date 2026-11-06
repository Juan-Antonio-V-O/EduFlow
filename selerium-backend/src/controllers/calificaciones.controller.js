// src/controllers/calificaciones.controller.js
/**
 * Controlador del historial de calificaciones.
 *
 * El alumno autenticado consulta únicamente sus propias calificaciones;
 * el uid se toma del token, nunca de un parámetro de la URL o del body.
 */

const entregasService = require('../services/entregas.service');
const { responderError } = require('../utils/responder-error');

/**
 * GET /api/calificaciones
 * Devuelve las entregas calificadas del alumno y un resumen por curso.
 */
const listarCalificaciones = async (req, res) => {
  try {
    const { calificaciones, resumen } = await entregasService.listarCalificaciones(req.user.uid);

    return res.json({
      success: true,
      data: calificaciones,
      resumen,
    });
  } catch (error) {
    return responderError(res, error, 'Error al listar calificaciones:');
  }
};

module.exports = {
  listarCalificaciones,
};
