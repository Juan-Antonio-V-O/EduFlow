// src/routes/auth.routes.js
const express = require('express');
const router = express.Router();
const { rateLimit } = require('express-rate-limit');

const authController = require('../controllers/auth.controller');
const perfilController = require('../controllers/perfil.controller');
const { verifyTokenAndRole } = require('../middlewares/auth.middlewares');
const authConfig = require('../config/auth.config');
const authValidators = require('../validators/auth.validators');
const { validarBody } = require('../validators/validate.middleware');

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
router.post(
  '/register',
  validarBody(authValidators.registerSchema),
  authController.register
);

// POST /api/auth/login -> Iniciar sesión con correo o matrícula
router.post(
  '/login',
  loginLimiter,
  validarBody(authValidators.loginSchema),
  authController.login
);

// POST /api/auth/activate -> Activar cuenta y establecer nueva contraseña
router.post(
  '/activate',
  validarBody(authValidators.activateSchema),
  authController.activate
);

// ---------------------------------------------------------------------------
// Perfil del usuario autenticado
// ---------------------------------------------------------------------------
// GET /api/auth/me -> Perfil público del usuario del token.
router.get(
  '/me',
  verifyTokenAndRole(['student', 'teacher']),
  perfilController.obtenerPerfil
);

// PATCH /api/auth/me -> Actualizar el nombre visible.
router.patch(
  '/me',
  verifyTokenAndRole(['student', 'teacher']),
  validarBody(authValidators.actualizarPerfilSchema),
  perfilController.actualizarPerfil
);

// POST /api/auth/change-password -> Cambiar contraseña con la actual.
router.post(
  '/change-password',
  verifyTokenAndRole(['student', 'teacher']),
  validarBody(authValidators.cambiarPasswordSchema),
  perfilController.cambiarPassword
);

module.exports = router;
