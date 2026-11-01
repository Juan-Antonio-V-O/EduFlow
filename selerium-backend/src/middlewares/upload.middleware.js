const multer = require('multer');
const { fileFilter } = require('./fileFilter.middleware');

// Configuración de almacenamiento (en memoria o disco local temporal)
// Usamos memoryStorage para poder subirlo directamente a Firebase Storage o procesarlo fácilmente
const storage = multer.memoryStorage();

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // Límite de 10 MB por archivo (ajustable)
  }
});

module.exports = upload;
