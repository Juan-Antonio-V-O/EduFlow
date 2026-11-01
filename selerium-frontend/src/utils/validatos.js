/**
 * Utilidades de validación para EduFlow / Selerium
 */

// Lista de tipos MIME permitidos para la carga de tareas y archivos
export const allowedMimes = [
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
 * Valida si un archivo cumple con los tipos MIME permitidos.
 * @param {File} file - El archivo a validar.
 * @returns {boolean} - True si es válido, false en caso contrario.
 */
export const validateFileType = (file) => {
  if (!file) return false;
  return allowedMimes.includes(file.type);
};
