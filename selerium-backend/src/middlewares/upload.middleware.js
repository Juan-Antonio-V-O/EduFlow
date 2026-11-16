const multer = require('multer');
const { fileFilter } = require('./fileFilter.middleware');
const storageConfig = require('../config/storage.config');

/**
 * Configuración de Multer para recibir archivos.
 *
 * - memoryStorage: el archivo queda en req.file.buffer (sin archivo temporal).
 *   Esto permite enviarlo directamente al driver de almacenamiento (local o FTP).
 * - fileFilter: aplica la lista de tipos MIME permitidos (declarados).
 * - limits.fileSize: rechaza archivos que superen MAX_FILE_SIZE_MB.
 *
 * La firma real del contenido se valida después, en
 * fileContent.middleware.js, cuando el buffer ya está disponible.
 */
const storage = multer.memoryStorage();

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  // Los navegadores envían los nombres de archivo en UTF-8. Sin esta opción
  // Busboy (el parser de Multer) los interpreta como latin1 y los nombres
  // con tildes o ñ se guardan como "GuÃ­a". Con "utf8" se conservan bien.
  defParamCharset: 'utf8',
  limits: {
    // Convertimos MB de configuración a bytes para Multer.
    fileSize: storageConfig.maxFileSizeMB * 1024 * 1024,
  },
});

module.exports = upload;
