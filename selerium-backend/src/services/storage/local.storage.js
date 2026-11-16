// src/services/storage/local.storage.js
/**
 * Driver de almacenamiento en disco local.
 *
 * Guarda los archivos dentro de LOCAL_STORAGE_PATH (por defecto
 * selerium-backend/storage) y devuelve una URL HTTP que Express sirve
 * desde la ruta /files.
 *
 * Es el driver ideal para desarrollo y para probar todo el flujo sin
 * necesidad de tener el servidor FTP montado.
 */

const fs = require('fs/promises');
const path = require('path');

const config = require('../../config/storage.config');
const { StorageError } = require('./storage.contract');
const { construirRutaRelativa, construirUrl } = require('./storage.utils');

/**
 * Convierte una ruta relativa del almacenamiento en una ruta absoluta,
 * verificando que el resultado siga dentro de la carpeta base.
 * Esto evita que un nombre malicioso pueda escribir fuera del storage.
 *
 * @param {string} storagePath Ruta relativa (ej. "tareas/123/archivo.pdf").
 * @returns {string} Ruta absoluta segura.
 */
function resolverRutaAbsoluta(storagePath) {
  const base = path.resolve(config.local.basePath);
  const absoluta = path.resolve(base, storagePath);

  // Comprobación defensiva contra path traversal ("../").
  if (absoluta !== base && !absoluta.startsWith(base + path.sep)) {
    throw new StorageError('PATH_INVALID', `Ruta de almacenamiento inválida: ${storagePath}`);
  }

  return absoluta;
}

/**
 * Guarda un archivo en disco.
 *
 * @param {Buffer} buffer          Contenido del archivo (Multer lo entrega en memoria).
 * @param {import('./storage.contract').SaveOptions} opciones
 * @returns {Promise<import('./storage.contract').StoredFile>}
 */
async function save(buffer, { fileName, mimeType, folder }) {
  // 1. Calcular una ruta relativa segura y única.
  const storagePath = construirRutaRelativa(folder, fileName);
  const rutaAbsoluta = resolverRutaAbsoluta(storagePath);

  try {
    // 2. Crear la carpeta destino si no existe (recursive evita errores EEXIST).
    await fs.mkdir(path.dirname(rutaAbsoluta), { recursive: true });

    // 3. Escribir el archivo completo. Si algo falla, no queda un archivo parcial
    //    porque writeFile reemplaza el destino de forma atómica en el sistema.
    await fs.writeFile(rutaAbsoluta, buffer);
  } catch (error) {
    throw new StorageError('LOCAL_WRITE', `No se pudo guardar el archivo en disco: ${storagePath}`, error);
  }

  // 4. Devolver la información que el controlador guardará en Firestore.
  return {
    storagePath,
    url: getUrl(storagePath),
    fileName: path.basename(storagePath),
    size: buffer.length,
    mimeType,
  };
}

/**
 * Elimina un archivo del disco.
 * Se usa como compensación si la subida tuvo éxito pero Firestore falló.
 *
 * @param {string} storagePath Ruta relativa devuelta por save().
 */
async function remove(storagePath) {
  const rutaAbsoluta = resolverRutaAbsoluta(storagePath);

  try {
    await fs.unlink(rutaAbsoluta);
  } catch (error) {
    // Si el archivo ya no existe, no es un error para quien llama.
    if (error.code === 'ENOENT') return;
    throw new StorageError('LOCAL_WRITE', `No se pudo eliminar el archivo: ${storagePath}`, error);
  }
}

/**
 * Construye la URL HTTP canónica de un archivo almacenado.
 * La API la firma al serializar la respuesta (ver url-firmada.js).
 *
 * @param {string} storagePath Ruta relativa devuelta por save().
 * @returns {string}
 */
function getUrl(storagePath) {
  return construirUrl(config.filesBaseUrl, storagePath);
}

module.exports = {
  driver: 'local',
  save,
  remove,
  getUrl,
};
