// src/routes/biblioteca.routes.js
/**
 * Rutas del módulo de biblioteca.
 *
 * Todas las rutas exigen un JWT válido. El rol se valida antes de llegar al
 * controlador:
 *  - teacher: puede subir y eliminar recursos de los cursos que imparte.
 *  - student: solo puede consultar recursos de sus cursos.
 *
 * El archivo se envía como multipart/form-data en el campo "archivo".
 * Para recursos externos (videos, enlaces) se envía JSON con "fileUrl".
 */

const express = require('express');
const router = express.Router();

const bibliotecaController = require('../controllers/biblioteca.controller');
const upload = require('../middlewares/upload.middleware');
const { validarContenidoSubido } = require('../middlewares/fileContent.middleware');
const { verifyTokenAndRole } = require('../middlewares/auth.middlewares');
const bibliotecaValidators = require('../validators/biblioteca.validators');
const { validarBody } = require('../validators/validate.middleware');

// POST /api/biblioteca -> profesor sube un recurso.
// upload.single('archivo') también deja pasar peticiones JSON sin archivo,
// que son las que usan fileUrl externa.
router.post(
  '/',
  verifyTokenAndRole(['teacher']),
  upload.single('archivo'),
  validarContenidoSubido,
  validarBody(bibliotecaValidators.crearRecursoSchema),
  bibliotecaController.crearRecurso
);

// GET /api/biblioteca -> listado filtrado según el rol.
router.get(
  '/',
  verifyTokenAndRole(['student', 'teacher']),
  bibliotecaController.listarRecursos
);

// GET /api/biblioteca/:id -> detalle con control de acceso.
router.get(
  '/:id',
  verifyTokenAndRole(['student', 'teacher']),
  bibliotecaController.obtenerRecurso
);

// DELETE /api/biblioteca/:id -> borrado lógico por el profesor del curso.
router.delete(
  '/:id',
  verifyTokenAndRole(['teacher']),
  bibliotecaController.eliminarRecurso
);

module.exports = router;
