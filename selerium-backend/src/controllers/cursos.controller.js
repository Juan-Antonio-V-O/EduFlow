// src/controllers/cursos.controller.js
/**
 * Controlador del módulo de cursos.
 *
 * La lógica de negocio vive en src/services/cursos.service.js. Este archivo
 * solo:
 *  - Lee los datos de la petición.
 *  - Llama al servicio correspondiente.
 *  - Devuelve una respuesta JSON uniforme.
 *
 * Todas las rutas requieren un JWT válido. Los permisos finos (dueño del
 * curso o alumno inscrito) se validan en el servicio.
 */

const cursosService = require('../services/cursos.service');
const { responderError } = require('../utils/responder-error');

/**
 * POST /api/cursos
 * Crea un curso para el profesor autenticado. Requiere rol teacher.
 */
const crearCurso = async (req, res) => {
  try {
    const curso = await cursosService.crearCurso(req.user, req.body);

    return res.status(201).json({
      success: true,
      message: 'Curso creado correctamente.',
      data: curso,
    });
  } catch (error) {
    return responderError(res, error, 'Error al crear curso:');
  }
};

/**
 * GET /api/cursos
 * - Profesor: cursos que imparte.
 * - Alumno: cursos en los que está inscrito.
 */
const listarCursos = async (req, res) => {
  try {
    const cursos = await cursosService.listarCursos(req.user);

    return res.json({
      success: true,
      data: cursos,
      total: cursos.length,
    });
  } catch (error) {
    return responderError(res, error, 'Error al listar cursos:');
  }
};

/**
 * GET /api/cursos/:id
 * Detalle con control de acceso por rol y propietario/inscripción.
 */
const obtenerCurso = async (req, res) => {
  try {
    const curso = await cursosService.obtenerCurso(req.user, req.params.id);

    return res.json({
      success: true,
      data: curso,
    });
  } catch (error) {
    return responderError(res, error, 'Error al obtener curso:');
  }
};

/**
 * PATCH /api/cursos/:id
 * Actualiza nombre, descripción o portada. Solo el profesor dueño.
 */
const actualizarCurso = async (req, res) => {
  try {
    const curso = await cursosService.actualizarCurso(
      req.user,
      req.params.id,
      req.body
    );

    return res.json({
      success: true,
      message: 'Curso actualizado correctamente.',
      data: curso,
    });
  } catch (error) {
    return responderError(res, error, 'Error al actualizar curso:');
  }
};

/**
 * DELETE /api/cursos/:id
 * Borrado lógico. Solo se permite si el curso no tiene contenido activo.
 */
const eliminarCurso = async (req, res) => {
  try {
    const resultado = await cursosService.eliminarCurso(
      req.user,
      req.params.id
    );

    return res.json({
      success: true,
      message: 'Curso eliminado correctamente.',
      data: resultado,
    });
  } catch (error) {
    return responderError(res, error, 'Error al eliminar curso:');
  }
};

module.exports = {
  crearCurso,
  listarCursos,
  obtenerCurso,
  actualizarCurso,
  eliminarCurso,
};
