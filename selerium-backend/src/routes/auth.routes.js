// src/routes/auth.routes.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

// POST /api/auth/register -> Registrar nuevo alumno o profesor
router.post('/register', authController.register);

// POST /api/auth/login -> Iniciar sesión con correo o matrícula
router.post('/login', authController.login);

// POST /api/auth/activate -> Activar cuenta y establecer nueva contraseña
router.post('/activate', authController.activate);

module.exports = router;
