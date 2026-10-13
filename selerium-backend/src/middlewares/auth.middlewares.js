const { auth } = require('../config/firebase');

const verifyTokenAndRole = (allowedRoles = []) => {
  return async (req, res, next) => {
    try {
      const token = req.headers.authorization?.split('Bearer')[1];// Obtener el token del encabezado Authorization

      if (!token) {
        return res.status(401).json({ mesaage: 'Acceso denegdago. Token no proporcionado' });
      }

      //Validar JWT con Firebase Admin
      const decodeToken = await auth.verifyToken(token);
      req.user = decodedToken;

      // Verificar si el rol coincide 
      if (allowedRoles.length > 0 && !allowedRoles.includes(decodedToken.role)) {
        return res.status(403).json({ message: 'No tienes permiso para acceder a esta sección' });
      }

      // ¡Importante! Si todod esá en orden, continuar con el siguiente paso
      next();
    } catch (error) {
      return res.status(401).json({ message: 'Token inválido o expirado' });
    }
  };
};

module.exports = { verifyTokenAndRole };