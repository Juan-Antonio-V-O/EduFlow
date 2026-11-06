// src/routes/entregas.routes.js
/**
 * Rutas de entregas que no cuelgan directamente de una tarea.
 */

const express = require('express');
const router = express.Router();

const entregasController = require('../controllers/entregas.controller');
const { verifyTokenAndRole } = require('../middlewares/auth.middlewares');

// PATCH /api/entregas/:id/calificar -> profesor dueño califica una entrega.
router.patch(
  '/:id/calificar',
  verifyTokenAndRole(['teacher']),
  entregasController.calificarEntrega
);

module.exports = router;
