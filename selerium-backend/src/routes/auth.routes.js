const { Router } = require('express');
const authController = require('../controllers/auth.controller');

const router = Router();

// Endpoints del Módulo de Autenticación
router.post('/login', authController.login);
router.post('/change-password', authController.changePassword);

module.exports = router;