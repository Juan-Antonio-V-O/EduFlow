// src/routes/tareas.routes.js
/**
 * Rutas del módulo de tareas.
 *
 * Todas las rutas exigen un JWT válido.
 * El rol se valida antes de llegar al controlador.
 */

const express = require('express');
const router = express.Router();

const tareasController = require('../controllers/tareas.controller');
const entregasController = require('../controllers/entregas.controller');
const upload = require('../middlewares/upload.middleware');
const { validarContenidoSubido } = require('../middlewares/fileContent.middleware');
const { verifyTokenAndRole } = require('../middlewares/auth.middlewares');
const tareasValidators = require('../validators/tareas.validators');
const { validarBody } = require('../validators/validate.middleware');

// ---------------------------------------------------------------------------
// Entrega de archivos (alumno)
// ---------------------------------------------------------------------------
// Se declara antes de las rutas con :id para que "entregar" no se confunda
// con un ID de tarea.
router.post(
  '/entregar',
  verifyTokenAndRole(['student']),
  upload.single('archivo'),
  validarContenidoSubido,
  validarBody(tareasValidators.entregarTareaSchema),
  tareasController.entregarTarea
);

// ---------------------------------------------------------------------------
// Rutas específicas de una tarea
// ---------------------------------------------------------------------------
// GET /api/tareas/:id/entregas -> profesor dueño lista las entregas.
router.get(
  '/:id/entregas',
  verifyTokenAndRole(['teacher']),
  entregasController.listarEntregasDeTarea
);

// GET /api/tareas/:id/mi-entrega -> alumno inscrito consulta su entrega.
router.get(
  '/:id/mi-entrega',
  verifyTokenAndRole(['student']),
  entregasController.obtenerMiEntrega
);

// ---------------------------------------------------------------------------
// CRUD de tareas
// ---------------------------------------------------------------------------
// POST /api/tareas -> profesor crea una tarea en un curso que imparte.
router.post(
  '/',
  verifyTokenAndRole(['teacher']),
  validarBody(tareasValidators.crearTareaSchema),
  tareasController.crearTarea
);

// GET /api/tareas -> alumno ve sus tareas; profesor ve las que creó.
router.get(
  '/',
  verifyTokenAndRole(['student', 'teacher']),
  tareasController.listarTareas
);

// GET /api/tareas/:id -> detalle con control de acceso.
router.get(
  '/:id',
  verifyTokenAndRole(['student', 'teacher']),
  tareasController.obtenerTarea
);

// PATCH /api/tareas/:id -> profesor dueño actualiza la tarea.
router.patch(
  '/:id',
  verifyTokenAndRole(['teacher']),
  validarBody(tareasValidators.actualizarTareaSchema),
  tareasController.actualizarTarea
);

// DELETE /api/tareas/:id -> profesor dueño hace borrado lógico.
router.delete(
  '/:id',
  verifyTokenAndRole(['teacher']),
  tareasController.eliminarTarea
);

module.exports = router;
