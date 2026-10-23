// src/config/firebase.js
const dotenv = require('dotenv');
dotenv.config();

// MOCK MODE: Si está activado, devolvemos objetos nulos sin cargar Firebase Admin
if (process.env.MOCK_MODE === 'true') {
  console.log('⚠️  [MOCK MODE] Firebase desactivado. Usando datos simulados.');
  module.exports = { admin: null, db: null, auth: null };
} else {
  // Conexión real a Firebase (resuelve ESM/CommonJS para Node 22)
  const firebaseAdminPkg = require('firebase-admin');
  const admin = firebaseAdminPkg.default || firebaseAdminPkg;
  const serviceAccount = require('./serviceAccountKey.json');

  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount)
    });
  }

  const db = admin.firestore();
  const auth = admin.auth();

  module.exports = { admin, db, auth };
}