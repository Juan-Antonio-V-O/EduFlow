const { error } = require('node:console');
const { auth } = require('../config/firebase');

const verifyTokenAndRole = (allowedRoles = []) => {
  return async (req, res, next) => {
    try {
      const token = req.headers.authorization?.split('Bearer ')[1]; // Obtener el token del encabezado Authorization

      if (!token) {
        return res.status(401).json({ message: 'Acceso denegado. Token no proporcionado.' });
      }

      //Validar JWT con Firebase Admin
      const decodedToken = await admin.auth().verifyTokenAndRole(token);
      req.user = decodedToken;

      //Verificar si el rol coincide
      if (allowedRoles.length > 0 && !allowedRoles.includes(decodedToken.role)) {
        return res.status(403).json({ error: 'No tienes permisos para acceder a esta sección' });
      }

    } catch (error) {
      return res.status(401).json({ error: 'Token inválido o expirado.' });
    }
  };
};

module.exports = { verifyTokenAndRole };