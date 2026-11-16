// tests/setup.js
/**
 * Configuración común de la suite.
 *
 * Debe importarse ANTES de src/app.js o de cualquier servicio, porque los
 * módulos leen process.env al cargarse. Los tests:
 *  - No tocan Firestore: MOCK_MODE=true.
 *  - No usan FTPS: STORAGE_DRIVER=local en una carpeta temporal.
 *  - No comparten el .env de desarrollo.
 *  - Silencian los logs normales; solo se muestran los errores.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');

const storageDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'selerium-tests-')
);

const JWT_SECRET_TEST = 'test-jwt-secret-con-mas-de-32-caracteres-0123456789';
const FILES_SECRET_TEST = 'test-files-secret-con-mas-de-32-caracteres-9876543210';

Object.assign(process.env, {
  NODE_ENV: 'test',

  // Sin Firebase real.
  MOCK_MODE: 'true',

  // Archivos en una carpeta temporal, aislada del storage de desarrollo.
  STORAGE_DRIVER: 'local',
  LOCAL_STORAGE_PATH: storageDir,
  FILES_STATIC_PATH: storageDir,
  FILES_BASE_URL: 'http://127.0.0.1:3000/files',
  MAX_FILE_SIZE_MB: '10',

  // Secretos exclusivos de la suite.
  JWT_SECRET: JWT_SECRET_TEST,
  JWT_EXPIRES_IN: '1h',
  FILES_SIGNING_SECRET: FILES_SECRET_TEST,
  FILES_URL_TTL_SECONDS: '3600',

  // Evitar que el rate-limit interfiera entre casos.
  LOGIN_RATE_MAX: '1000',
  LOGIN_RATE_WINDOW_MS: '60000',

  // Logs silenciosos salvo errores inesperados.
  LOG_LEVEL: 'error',
  LOG_FORMAT: 'text',
});

/** Borra la carpeta temporal al terminar el proceso de test. */
function limpiarStorage() {
  try {
    fs.rmSync(storageDir, { recursive: true, force: true });
  } catch (error) {
    // Si el sistema operativo ya la borró, no hay nada que hacer.
  }
}

process.once('exit', limpiarStorage);

module.exports = {
  storageDir,
  JWT_SECRET_TEST,
  FILES_SECRET_TEST,
};
