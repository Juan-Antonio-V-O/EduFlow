const { auth } = require('../config/firebase');

async function verifyToken(req, res, next) {
  const token = req.headers.authorization?.split('Bearer ')[1];
  if (!token) return res.status(401).json({ error: 'Token no proporcionado' });

  try {
    const decodedToken = await auth.verifyIdToken(token);
    req.user = decodedToken; // Contiene uid, email, etc.
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Token inválido o expirado' });
  }
}

module.exports = verifyToken;