// src/config/firebase.js

// Si MOCK_MODE está activo, no intentamos conectar a Firebase
// Esto evita el error de "serviceAccountKey.json vacío"
if (process.env.MOCK_MODE === 'true') {
  console.log('⚠️  [MOCK MODE] Firebase desactivado. Usando datos simulados.');
  module.exports = { admin: null, db: null, auth: null };
} else {
  // Conexión real a Firebase (solo cuando MOCK_MODE=false y la clave esté disponible)
  const admin = require('firebase-admin');
  const serviceAccount = require('./serviceAccountKey.json');

  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
  });

  const db = admin.firestore();
  const auth = admin.auth();

  module.exports = { admin, db, auth };
}