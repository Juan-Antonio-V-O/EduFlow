// src/config/firebase.js
/**
 * Inicialización de Firebase Admin.
 *
 * Firebase se usa únicamente para Firestore (usuarios, tareas, entregas,
 * biblioteca, etc.) y Auth (login). Los archivos ya NO se suben a Firebase
 * Storage: el almacenamiento se maneja con el adaptador de
 * src/services/storage (disco local o FTP/FTPS).
 */

const dotenv = require('dotenv');
dotenv.config();

// MOCK MODE: si está activado, devolvemos objetos nulos sin cargar Firebase.
if (process.env.MOCK_MODE === 'true') {
  console.log('⚠️  [MOCK MODE] Firebase desactivado. Usando datos simulados.');
  module.exports = { admin: null, db: null, auth: null };
} else {
  const admin = require('firebase-admin');
  const { getFirestore } = require('firebase-admin/firestore');
  const { getAuth } = require('firebase-admin/auth');
  const serviceAccount = require('./serviceAccountKey.json');

  // getApps() es el método oficial para validar si ya fue inicializado.
  if (!admin.getApps().length) {
    admin.initializeApp({
      credential: admin.cert(serviceAccount),
    });
  }

  const db = getFirestore();
  const auth = getAuth();

  module.exports = { admin, db, auth };
}
