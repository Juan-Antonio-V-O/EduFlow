const authService = require('../services/auth.service');

async function login(req, res) {
  try {
    const { identifier, password } = req.body;

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Identificador y contraseña requeridos.' });
    }

    const result = await authService.authenticateUser(identifier, password);
    return res.status(200).json(result);

  } catch (error) {
    return res.status(401).json({ error: error.message });
  }
}

module.exports = { login };