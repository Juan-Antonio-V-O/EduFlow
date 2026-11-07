// src/middlewares/auth.middlewares.js
/**
 * Middlewares de autenticación y autorización.
 *
 * Uso recomendado en rutas protegidas:
 *
 *   router.post('/entregar',
 *     verifyTokenAndRole(['student'], { allowLegacy: authConfig.allowLegacyUpload }),
 *     upload.single('archivo'),
 *     controller
 *   );
 *
 * El token se envía en el header:
 *   Authorization: Bearer <token>
 */

const { verificarToken } = require('../services/token.service');

/**
 * Extrae el token del header Authorization.
 * Devuelve null si el formato no es "Bearer <token>".
 *
 * @param {import('express').Request} req
 * @returns {string|null}
 */
function extraerToken(req) {
  const header = req.headers.authorization || '';
  const [esquema, token] = header.split(' ');

  if (esquema !== 'Bearer' || !token) return null;
  return token;
}

/**
 * Verifica el token y, opcionalmente, el rol del usuario.
 *
 * @param {string[]} allowedRoles Roles permitidos. Vacío = cualquier rol autenticado.
 * @param {{allowLegacy?: boolean}} options
 *   allowLegacy: si es true y no hay token, deja pasar con req.user = null.
 *   Se usa SOLO durante la transición mientras el frontend adopta el token.
 * @returns {import('express').RequestHandler}
 */
const verifyTokenAndRole = (allowedRoles = [], options = {}) => {
  return (req, res, next) => {
    const token = extraerToken(req);

    // Sin token: rechazar o permitir el modo legado temporal.
    if (!token) {
      if (options.allowLegacy) {
        req.user = null;
        req.authLegacy = true;
        console.warn(
          `[AUTH] Petición sin token aceptada por ALLOW_LEGACY_UPLOAD=true (${req.method} ${req.originalUrl})`
        );
        return next();
      }

      return res.status(401).json({
        success: false,
        message: 'Token no proporcionado. Inicia sesión nuevamente.',
        // Código estable para que el frontend distinga este caso sin
        // depender del texto del mensaje.
        code: 'UNAUTHORIZED',
      });
    }

    // Con token: verificar firma, emisor y expiración.
    try {
      const payload = verificarToken(token);

      req.user = {
        uid: payload.uid || payload.sub,
        role: payload.role,
        email: payload.email,
        name: payload.name,
        matricula: payload.matricula,
      };

      if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: 'No tienes permiso para realizar esta acción.',
          // Mismo código que usan los servicios para los permisos de negocio.
          code: 'FORBIDDEN',
        });
      }

      return next();
    } catch (error) {
      const expirado = error.name === 'TokenExpiredError';

      return res.status(401).json({
        success: false,
        message: expirado ? 'Tu sesión expiró. Inicia sesión nuevamente.' : 'Token inválido.',
        code: 'UNAUTHORIZED',
      });
    }
  };
};

// Middleware para rutas que solo requieren estar autenticado (cualquier rol).
const verifyToken = verifyTokenAndRole([]);

/**
 * Middleware para exigir uno o varios roles después de verifyToken.
 * Se ofrece por separado para rutas que ya validaron el token antes.
 *
 * @param {...string} roles
 * @returns {import('express').RequestHandler}
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Token no proporcionado. Inicia sesión nuevamente.',
        // Código estable para que el frontend distinga este caso sin
        // depender del texto del mensaje.
        code: 'UNAUTHORIZED',
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'No tienes permiso para realizar esta acción.',
        code: 'FORBIDDEN',
      });
    }

    return next();
  };
};

module.exports = { verifyTokenAndRole, verifyToken, requireRole };
