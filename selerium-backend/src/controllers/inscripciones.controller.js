// src/controllers/inscripciones.controller.js
/**
 * Controlador del módulo de inscripciones.
 *
 * La lógica vive en src/services/inscripciones.service.js. Todas las rutas
 * exigen rol teacher y que el profesor sea propietario del curso; esa última
 * comprobación se hace en el servicio.
 */

const inscripcionesService = require('../services/inscripciones.service');
const { responderError } = require('../utils/responder-error');

/**
 * GET /api/cursos/:id/alumnos
 * Lista los alumnos inscritos en el curso.
 */
const listarAlumnos = async (req, res) => {
  try {
    const alumnos = await inscripcionesService.listarAlumnos(
      req.user,
      req.params.id
    );

    return res.json({
      success: true,
      data: alumnos,
      total: alumnos.length,
    });
  } catch (error) {
    return responderError(res, error, 'Error al listar alumnos del curso:');
  }
};

/**
 * POST /api/cursos/:id/alumnos
 * Inscribe a un alumno por studentId, email o matrícula.
 */
const inscribirAlumno = async (req, res) => {
  try {
    const inscripcion = await inscripcionesService.inscribirAlumno(
      req.user,
      req.params.id,
      req.body
    );

    return res.status(201).json({
      success: true,
      message: 'Alumno inscrito correctamente.',
      data: inscripcion,
    });
  } catch (error) {
    return responderError(res, error, 'Error al inscribir alumno:');
  }
};

/**
 * DELETE /api/cursos/:id/alumnos/:studentId
 * Desinscribe a un alumno con borrado lógico.
 */
const desinscribirAlumno = async (req, res) => {
  try {
    const resultado = await inscripcionesService.desinscribirAlumno(
      req.user,
      req.params.id,
      req.params.studentId
    );

    return res.json({
      success: true,
      message: 'Alumno desinscrito correctamente.',
      data: resultado,
    });
  } catch (error) {
    return responderError(res, error, 'Error al desinscribir alumno:');
  }
};

module.exports = {
  listarAlumnos,
  inscribirAlumno,
  desinscribirAlumno,
};
