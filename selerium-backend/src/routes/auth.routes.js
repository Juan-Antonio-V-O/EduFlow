// src/routes/auth.routes.js
const express = require('express');
const router = express.Router();
const { rateLimit } = require('express-rate-limit');

const authController = require('../controllers/auth.controller');
const authConfig = require('../config/auth.config');

// Limita los intentos de login para dificultar ataques de fuerza bruta.
// Los inicios de sesión exitosos no cuentan para el límite.
const loginLimiter = rateLimit({
  windowMs: authConfig.loginRateWindowMs,
  max: authConfig.loginRateMax,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: 'Demasiados intentos de inicio de sesión. Espera unos minutos e intenta de nuevo.',
  },
});

// POST /api/auth/register -> Registrar nuevo alumno o profesor
router.post('/register', authController.register);

// POST /api/auth/login -> Iniciar sesión con correo o matrícula
router.post('/login', loginLimiter, authController.login);

// POST /api/auth/activate -> Activar cuenta y establecer nueva contraseña
router.post('/activate', authController.activate);

module.exports = router;
