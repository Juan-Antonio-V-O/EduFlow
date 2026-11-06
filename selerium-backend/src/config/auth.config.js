// src/config/auth.config.js
/**
 * Configuración de autenticación (JWT) y de la transición de frontend.
 *
 * Se carga una sola vez al arrancar. Si falta el secreto o es demasiado
 * corto, el servidor falla de inmediato en lugar de emitir tokens inseguros.
 */

require('dotenv').config();

const JWT_SECRET = process.env.JWT_SECRET || '';

// 32 caracteres es el mínimo razonable para HS256.
if (JWT_SECRET.length < 32) {
  throw new Error(
    'JWT_SECRET no está definido o es demasiado corto (mínimo 32 caracteres). ' +
    'Agrégalo al archivo .env antes de arrancar el servidor.'
  );
}

/** Convierte una variable de entorno a entero positivo. */
function aEntero(valor, porDefecto) {
  const numero = Number.parseInt(valor, 10);
  return Number.isFinite(numero) && numero > 0 ? numero : porDefecto;
}

module.exports = {
  // Clave con la que se firman y verifican los tokens.
  jwtSecret: JWT_SECRET,

  // Vigencia del token (ej. 8h, 30m, 7d).
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '8h',

  // Emisor incluido en el token; se valida al verificar para evitar tokens ajenos.
  jwtIssuer: 'selerium-backend',

  // MODO TRANSITORIO: permite subir entregas sin token usando el alumnoId del body.
  // Debe ser false en cuanto el frontend envíe Authorization: Bearer <token>.
  allowLegacyUpload: String(process.env.ALLOW_LEGACY_UPLOAD || 'false').toLowerCase() === 'true',

  // Límite de intentos de login (protección contra fuerza bruta).
  loginRateMax: aEntero(process.env.LOGIN_RATE_MAX, 20),
  loginRateWindowMs: aEntero(process.env.LOGIN_RATE_WINDOW_MS, 15 * 60 * 1000),
};
