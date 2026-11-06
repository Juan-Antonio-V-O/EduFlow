// src/controllers/entregas.controller.js
/**
 * Controlador de entregas y calificación.
 *
 * Las rutas de listado cuelgan de /api/tareas/:id (porque la entrega pertenece
 * a una tarea), mientras que la calificación vive en /api/entregas/:id/calificar.
 */

const tareasService = require('../services/tareas.service');
const entregasService = require('../services/entregas.service');
const { responderError } = require('../utils/responder-error');
const { ApiError } = require('../utils/api-error');

/**
 * GET /api/tareas/:id/entregas
 * Profesor dueño de la tarea: lista las entregas de sus alumnos.
 */
const listarEntregasDeTarea = async (req, res) => {
  try {
    // Verifica que la tarea exista y que el profesor sea su dueño.
    const tarea = await tareasService.verificarProfesorDuenoTarea(req.params.id, req.user);

    const data = await entregasService.listarEntregasDeTarea(tarea.id);

    return res.json({
      success: true,
      data,
      total: data.length,
      tarea: {
        id: tarea.id,
        title: tarea.title || '',
        maxScore: tareasService.maxScoreDe(tarea),
      },
    });
  } catch (error) {
    return responderError(res, error, 'Error al listar entregas:');
  }
};

/**
 * GET /api/tareas/:id/mi-entrega
 * Alumno inscrito: devuelve su entrega o null si todavía no ha entregado.
 */
const obtenerMiEntrega = async (req, res) => {
  try {
    // Verifica tarea visible + inscripción del alumno en el curso.
    const tarea = await tareasService.verificarAccesoAlumnoTarea(req.params.id, req.user);

    const entrega = await entregasService.obtenerMiEntrega(tarea.id, req.user.uid);

    return res.json({
      success: true,
      data: entrega,
      tareaId: tarea.id,
    });
  } catch (error) {
    return responderError(res, error, 'Error al obtener la entrega del alumno:');
  }
};

/**
 * PATCH /api/entregas/:id/calificar
 * Profesor dueño de la tarea: asigna nota y comentario a una entrega.
 */
const calificarEntrega = async (req, res) => {
  try {
    const entrega = await entregasService.obtenerEntregaInterna(req.params.id);

    if (!entrega) {
      throw new ApiError(404, 'Entrega no encontrada.', 'SUBMISSION_NOT_FOUND');
    }

    // La tarea dueña de la entrega debe pertenecer al profesor autenticado.
    const tarea = await tareasService.verificarProfesorDuenoTarea(
      entrega.assignmentId,
      req.user
    );

    const actualizada = await entregasService.calificarEntrega({
      entrega,
      tarea,
      grade: req.body.grade,
      feedback: req.body.feedback,
      usuario: req.user,
    });

    return res.json({
      success: true,
      message: 'Entrega calificada correctamente.',
      data: actualizada,
    });
  } catch (error) {
    return responderError(res, error, 'Error al calificar entrega:');
  }
};

module.exports = {
  listarEntregasDeTarea,
  obtenerMiEntrega,
  calificarEntrega,
};
