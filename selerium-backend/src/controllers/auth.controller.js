//src/controllers/auth.controller.js
const authService = require('../services/auth.service');

const login = async (req, res) => {
  const { email, password } = req.body;
  try {
    const { email, password } = req.body;

    //Validación básica de entrada
    if (!email || !password) {
      return res.status(400).json({ message: 'Email y contraseña son requeridos' });
    }

    const result = await loginSerivice(email, password);

    //Si requiere activación, retornamos un mensaje específico
    if (result.status === 'REQUIERES_ACTIVACION') {
      return res.status(200).json({
        requiresActivation: true,
        data: result
      });
    }

    //Si el inicio de sesión es exitoso, retornamos los datos del usuario
    return res.status(200).json({
      requiresActivation: false,
      data: result
    });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

module.exports = { login };