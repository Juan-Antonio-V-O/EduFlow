// src/services/storage/index.js
/**
 * Fábrica del adaptador de almacenamiento.
 *
 * Lee STORAGE_DRIVER y devuelve la implementación correspondiente.
 * El resto del backend importa SIEMPRE desde este archivo:
 *
 *   const { storage } = require('../services/storage');
 *   await storage.save(buffer, { fileName, mimeType, folder });
 *
 * Gracias a esta indirección, cambiar de disco local a FTP/FTPS (o a S3 en
 * el despliegue) es solo cuestión de configuración, no de código.
 */

const config = require('../../config/storage.config');
const { StorageError } = require('./storage.contract');

/**
 * Crea (o reutiliza) el driver configurado.
 * Se ejecuta una sola vez al importar este módulo, para fallar rápido si
 * la configuración es inválida.
 *
 * @returns {Object} Driver con save(), remove() y getUrl().
 */
function crearAlmacenamiento() {
  switch (config.driver) {
    case 'local':
      // Guarda en el disco de esta máquina (desarrollo).
      return require('./local.storage');

    case 'ftp':
      // Sube a un servidor FTP/FTPS (requiere basic-ftp y credenciales en .env).
      return require('./ftp.storage');

    case 's3':
      // Reservado para el despliegue: misma interfaz, otro destino.
      throw new StorageError(
        'DRIVER_NOT_IMPLEMENTED',
        'El driver S3 todavía no está implementado. Usa STORAGE_DRIVER=local o ftp.'
      );

    default:
      // Config ya valida esto, pero se deja por seguridad.
      throw new StorageError('DRIVER_INVALID', `Driver de almacenamiento desconocido: ${config.driver}`);
  }
}

// Instancia única del driver elegido.
const storage = crearAlmacenamiento();

module.exports = {
  storage,
  crearAlmacenamiento,
  StorageError,
};
