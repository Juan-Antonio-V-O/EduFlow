const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const userModel = require('../models/user.model'); // Tu consulta a la BD

async function authenticateUser(identifier, inputPassword) {
  // 1. Buscar usuario por matrícula o email
  const user = await userModel.findByIdentifier(identifier);
  if (!user) {
    throw new Error('Credenciales inválidas.');
  }

  // 2. Comparar la contraseña ingresada con el hash
  const isMatch = await bcrypt.compare(inputPassword, user.passwordHash);
  if (!isMatch) {
    throw new Error('Credenciales inválidas.');
  }

  // 3. Evaluar primer inicio de sesión
  if (user.isFirstLogin) {
    return {
      status: 'REQUIRE_PASSWORD_CHANGE',
      message: 'Debe cambiar su contraseña comodín antes de continuar.',
      userId: user.id
    };
  }

  // 4. Si no es primer inicio, emitir Token JWT definitivo
  const token = jwt.sign(
    { userId: user.id, role: user.role },
    process.env.JWT_SECRET || 'clave_secreta_provisoria',
    { expiresIn: '8h' }
  );

  return {
    status: 'SUCCESS',
    token,
    user: {
      id: user.id,
      fullName: user.fullName,
      role: user.role, // 'ALUMNO' o 'PROFESOR'
      email: user.email
    }
  };
}

module.exports = { authenticateUser };