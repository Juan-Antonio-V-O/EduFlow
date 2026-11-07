// src/routes/cursos.routes.js
/**
 * Rutas del módulo de cursos.
 *
 * Todas las rutas exigen un JWT válido:
 *  - teacher: lista y administra únicamente los cursos que imparte.
 *  - student: lista y consulta únicamente los cursos en los que está inscrito.
 *
 * La creación, actualización y borrado requieren rol teacher. El servicio
 * comprueba además que el profesor sea el propietario real del curso.
 */

const express = require('express');
const router = express.Router();

const cursosController = require('../controllers/cursos.controller');
const { verifyTokenAndRole } = require('../middlewares/auth.middlewares');

// POST /api/cursos -> profesor crea un curso propio.
router.post(
  '/',
  verifyTokenAndRole(['teacher']),
  cursosController.crearCurso
);

// GET /api/cursos -> listado filtrado según el rol.
router.get(
  '/',
  verifyTokenAndRole(['student', 'teacher']),
  cursosController.listarCursos
);

// GET /api/cursos/:id -> detalle con control de acceso.
router.get(
  '/:id',
  verifyTokenAndRole(['student', 'teacher']),
  cursosController.obtenerCurso
);

// PATCH /api/cursos/:id -> profesor dueño actualiza el curso.
router.patch(
  '/:id',
  verifyTokenAndRole(['teacher']),
  cursosController.actualizarCurso
);

// DELETE /api/cursos/:id -> profesor dueño hace borrado lógico.
router.delete(
  '/:id',
  verifyTokenAndRole(['teacher']),
  cursosController.eliminarCurso
);

module.exports = router;
