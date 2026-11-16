/**
 * Utilidades y middlewares de validación para el BackEnd
 *
 * Nota: este filtro solo comprueba el MIME declarado por el cliente. La
 * firma real del contenido se valida en fileContent.middleware.js.
 */

const allowedMimes = [
  // Imágenes
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/tiff',
  // Documentos
  'application/pdf',
  'application/msword', // .doc
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // .docx
  'application/vnd.ms-excel', // .xls
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
  'application/vnd.ms-powerpoint', // .ppt
  'application/vnd.openxmlformats-officedocument.presentationml.presentation', // .pptx
  'text/plain', // .txt
  // Audio y Video
  'audio/mpeg', // .mp3
  'audio/wav', // .wav
  'video/mp4', // .mp4
  'video/quicktime', // .mov
  'video/x-msvideo', // .avi
  // Comprimidos (por si acaso)
  'application/zip',
  'application/x-rar-compressed'
];

/**
 * Filtro de archivos para Multer (BackEnd)
 */
const fileFilter = (req, file, cb) => {
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    // Se marca el error con un código propio para que el manejador global
    // de index.js pueda responder JSON (400) en lugar de HTML con stack trace.
    const error = new Error(
      'Tipo de archivo no permitido. Solo se aceptan imágenes, documentos, audios, videos y archivos comprimidos compatibles.'
    );
    error.code = 'INVALID_FILE_TYPE';
    error.status = 400;
    cb(error, false);
  }
};

module.exports = {
  allowedMimes,
  fileFilter
};
