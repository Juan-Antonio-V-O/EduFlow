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

const path = require('path');
const logger = require('../utils/logger');

// MOCK MODE: si está activado, devolvemos objetos nulos sin cargar Firebase.
if (process.env.MOCK_MODE === 'true') {
  logger.info('⚠️  [MOCK MODE] Firebase desactivado. Usando datos simulados.');
  module.exports = { admin: null, db: null, auth: null };
} else {
  const admin = require('firebase-admin');
  const { getFirestore } = require('firebase-admin/firestore');
  const { getAuth } = require('firebase-admin/auth');

  // Ruta configurable para facilitar despliegues sin copiar la clave dentro
  // del repositorio. Si es relativa, se resuelve desde selerium-backend/.
  const rutaCuenta =
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
    './src/config/serviceAccountKey.json';
  const rutaAbsoluta = path.isAbsolute(rutaCuenta)
    ? rutaCuenta
    : path.resolve(__dirname, '..', '..', rutaCuenta);
  const serviceAccount = require(rutaAbsoluta);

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
