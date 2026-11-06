// src/services/token.service.js
/**
 * Servicio de tokens JWT.
 *
 * El backend emite el token después de validar la contraseña con bcrypt
 * (ver auth.service.js). El token incluye uid y rol para que los middlewares
 * puedan autorizar sin consultar Firestore en cada petición.
 */

const jwt = require('jsonwebtoken');
const authConfig = require('../config/auth.config');

/**
 * Genera un JWT firmado para un usuario ya autenticado.
 *
 * @param {{uid:string, role:string, email?:string, name?:string, matricula?:string}} usuario
 * @returns {string} Token JWT.
 */
function generarToken(usuario) {
  if (!usuario || !usuario.uid || !usuario.role) {
    throw new Error('No se puede generar un token sin uid y role.');
  }

  return jwt.sign(
    {
      uid: usuario.uid,
      role: usuario.role,
      email: usuario.email,
      name: usuario.name,
      matricula: usuario.matricula,
    },
    authConfig.jwtSecret,
    {
      expiresIn: authConfig.jwtExpiresIn,
      issuer: authConfig.jwtIssuer,
      subject: usuario.uid, // estándar "sub"; se mantiene también "uid" por claridad
    }
  );
}

/**
 * Verifica la firma, el emisor y la expiración de un token.
 * Lanza un error si el token es inválido o expiró.
 *
 * @param {string} token
 * @returns {object} Payload decodificado.
 */
function verificarToken(token) {
  return jwt.verify(token, authConfig.jwtSecret, {
    issuer: authConfig.jwtIssuer,
  });
}

module.exports = { generarToken, verificarToken };
