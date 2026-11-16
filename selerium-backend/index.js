// index.js - Punto de entrada del servidor Selerium Backend
//
// La aplicación Express vive en src/app.js para poder testearla sin abrir un
// puerto fijo. Este archivo solo carga el entorno y levanta el servidor.

require('dotenv').config();

const app = require('./src/app');
const logger = require('./src/utils/logger');
const storageConfig = require('./src/config/storage.config');

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, () => {
  logger.info(`Servidor de Selerium corriendo exitosamente en http://localhost:${PORT}`);
  logger.info(`Almacenamiento de archivos: ${storageConfig.driver}`);
});

// Cierre ordenado: deja de aceptar peticiones y termina el proceso. Se usa
// en desarrollo al pulsar Ctrl+C y en producción con SIGTERM (systemd, Docker).
function cerrar(senal) {
  logger.info(`Señal ${senal} recibida. Cerrando el servidor...`);

  server.close(() => {
    logger.info('Servidor cerrado correctamente.');
    process.exit(0);
  });

  // Si alguna conexión queda colgada, no bloquear el apagado indefinidamente.
  setTimeout(() => {
    logger.warn('Cierre forzado tras 5 segundos de espera.');
    process.exit(1);
  }, 5000).unref();
}

process.on('SIGTERM', () => cerrar('SIGTERM'));
process.on('SIGINT', () => cerrar('SIGINT'));
