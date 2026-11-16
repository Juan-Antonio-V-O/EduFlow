// src/routes/entregas.routes.js
/**
 * Rutas de entregas que no cuelgan directamente de una tarea.
 */

const express = require('express');
const router = express.Router();

const entregasController = require('../controllers/entregas.controller');
const { verifyTokenAndRole } = require('../middlewares/auth.middlewares');
const tareasValidators = require('../validators/tareas.validators');
const { validarBody } = require('../validators/validate.middleware');

// PATCH /api/entregas/:id/calificar -> profesor dueño califica una entrega.
router.patch(
  '/:id/calificar',
  verifyTokenAndRole(['teacher']),
  validarBody(tareasValidators.calificarEntregaSchema),
  entregasController.calificarEntrega
);

module.exports = router;
