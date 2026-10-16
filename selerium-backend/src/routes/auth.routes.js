//src/routes/auth.routes.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');

//POST /api/auth/login
router.post('/login', authController.login);

//POST /api/auth/activate -> Actvar cuentaa y establecer nueva contraseña
router.post('/activate', authController.activate);

module.exports = router;