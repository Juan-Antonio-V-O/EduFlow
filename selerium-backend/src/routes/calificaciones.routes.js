// src/routes/calificaciones.routes.js
/**
 * Rutas del historial de calificaciones del alumno.
 */

const express = require('express');
const router = express.Router();

const calificacionesController = require('../controllers/calificaciones.controller');
const { verifyTokenAndRole } = require('../middlewares/auth.middlewares');

// GET /api/calificaciones -> el alumno autenticado consulta sus calificaciones.
router.get(
  '/',
  verifyTokenAndRole(['student']),
  calificacionesController.listarCalificaciones
);

module.exports = router;
