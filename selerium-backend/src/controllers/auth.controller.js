// src/controllers/auth.controller.js

const { loginService, activateAccountService, registerService } = require('../services/auth.service');
const { generarToken } = require('../services/token.service');
const authConfig = require('../config/auth.config');

/**
 * register - Controlador para dar de alta nuevos usuarios.
 * POST /api/auth/register
 */
const register = async (req, res) => {
  try {
    const { name, email, matricula, role, password } = req.body;

    if (!name || !email || !matricula || !role || !password) {
      return res.status(400).json({
        message: 'Todos los campos son requeridos: name, email, matricula, role y password.'
      });
    }

    const result = await registerService({ name, email, matricula, role, password });
    return res.status(201).json(result);

  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
};

/**
 * login - Controlador para inicio de sesión.
 * POST /api/auth/login
 */
const login = async (req, res) => {
  try {
    const identifier = req.body.identifier || req.body.email;
    const { password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({
        message: 'Correo/Matrícula y contraseña son requeridos'
      });
    }

    const result = await loginService(identifier, password);

    if (result.status === 'REQUIERES_ACTIVACION') {
      return res.status(200).json({
        requiresActivation: true,
        data: result
      });
    }

    // El login exitoso emite un JWT que el frontend debe enviar
    // en el header "Authorization: Bearer <token>" en rutas protegidas.
    const token = generarToken(result.user);

    return res.status(200).json({
      requiresActivation: false,
      token,
      tokenType: 'Bearer',
      expiresIn: authConfig.jwtExpiresIn,
      data: result
    });

  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
};

/**
 * activate - Controlador para activar cuenta por primera vez.
 * POST /api/auth/activate
 */
const activate = async (req, res) => {
  try {
    const { userId, newPassword } = req.body;

    if (!userId || !newPassword) {
      return res.status(400).json({
        message: 'El identificador de usuario y la nueva contraseña son requeridos.'
      });
    }

    const result = await activateAccountService(userId, newPassword);
    return res.status(200).json(result);

  } catch (error) {
    return res.status(400).json({ message: error.message });
  }
};

module.exports = { login, activate, register };
