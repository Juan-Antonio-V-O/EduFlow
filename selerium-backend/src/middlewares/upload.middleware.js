const multer = require('multer');
const { fileFilter } = require('./fileFilter.middleware');
const storageConfig = require('../config/storage.config');

/**
 * Configuración de Multer para recibir archivos.
 *
 * - memoryStorage: el archivo queda en req.file.buffer (sin archivo temporal).
 *   Esto permite enviarlo directamente al driver de almacenamiento (local o FTP).
 * - fileFilter: aplica la lista de tipos MIME permitidos.
 * - limits.fileSize: rechaza archivos que superen MAX_FILE_SIZE_MB.
 */
const storage = multer.memoryStorage();

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    // Convertimos MB de configuración a bytes para Multer.
    fileSize: storageConfig.maxFileSizeMB * 1024 * 1024,
  },
});

module.exports = upload;
