// src/routes/tareas.routes.js
const express = require('express');
const router = express.Router();
const tareasController = require('../controllers/tareas.controller');
const upload = require('../middlewares/upload.middleware');

// POST /api/tareas/entregar -> Subir archivo y registrar entrega de tarea (Estudiante)
// 'archivo' es el nombre del campo (key) en el FormData que envía el frontend
router.post('/entregar', upload.single('archivo'), tareasController.entregarTarea);

module.exports = router;
