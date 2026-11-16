// src/services/storage/storage.contract.js
/**
 * Contrato común para todos los adaptadores de almacenamiento.
 *
 * Cualquier driver (local, ftp, s3) debe exponer exactamente estas funciones.
 * El controlador solo conoce este contrato, por lo que puede cambiar el
 * almacenamiento sin tocar la lógica de tareas o biblioteca.
 */

/**
 * Resultado que devuelve save() y que luego se guarda en Firestore.
 *
 * @typedef {Object} StoredFile
 * @property {string} storagePath Ruta relativa dentro del almacenamiento,
 *                                por ejemplo: "tareas/<alumnoId>/123_tarea.pdf".
 * @property {string} url         URL HTTP canónica (sin firma). Los endpoints
 *                                generan una URL firmada al serializar; ver
 *                                src/services/storage/url-firmada.js.
 * @property {string} fileName    Nombre del archivo tal como quedó almacenado.
 * @property {number} size        Tamaño en bytes.
 * @property {string} mimeType    Tipo MIME reportado por el navegador.
 */

/**
 * Opciones que recibe save().
 *
 * @typedef {Object} SaveOptions
 * @property {string} fileName Nombre original del archivo (se sanea antes de guardar).
 * @property {string} mimeType Tipo MIME del archivo.
 * @property {string} folder   Carpeta lógica de destino (ej. "tareas/<alumnoId>").
 */

/**
 * Error propio del almacenamiento.
 *
 * Sirve para distinguir fallos del driver (FTP caído, timeout, permisos)
 * de errores de negocio. El controlador puede responder 502 ante un
 * StorageError sin exponer detalles internos al frontend.
 *
 * Códigos usados:
 *  - FTP_CONNECT       No se pudo abrir la conexión con el servidor FTP.
 *  - FTP_UPLOAD        La conexión funcionó pero la subida falló.
 *  - FTP_DELETE        No se pudo borrar un archivo remoto.
 *  - PATH_INVALID      La ruta calculada intentaba salir de la carpeta base.
 *  - LOCAL_WRITE       Fallo de escritura/lectura en el disco local.
 *  - DRIVER_INVALID    El driver configurado no existe.
 *  - DRIVER_NOT_IMPLEMENTED  El driver existe en el diseño pero aún no se implementó.
 */
class StorageError extends Error {
  /**
   * @param {string} code    Código corto del error (ver lista arriba).
   * @param {string} message Mensaje legible para logs internos.
   * @param {Error}  [cause] Error original que provocó la falla.
   */
  constructor(code, message, cause) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
    if (cause) this.cause = cause;
  }
}

module.exports = { StorageError };
