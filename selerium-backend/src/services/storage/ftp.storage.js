// src/services/storage/ftp.storage.js
/**
 * Driver de almacenamiento FTP / FTPS.
 *
 * Sube los archivos al servidor FTP configurado en el .env. Usa "basic-ftp",
 * que soporta tanto FTP plano como FTPS explícito (AUTH TLS).
 *
 * IMPORTANTE: FTP solo se usa entre el backend y el servidor de archivos.
 * El navegador nunca habla FTP: recibe una URL HTTP construida con
 * FILES_BASE_URL y servida por Express o nginx.
 */

const path = require('path');
const { Readable } = require('stream');
const { Client } = require('basic-ftp');

const config = require('../../config/storage.config');
const { StorageError } = require('./storage.contract');
const { construirRutaRelativa, construirUrl } = require('./storage.utils');

/**
 * Abre una conexión con el servidor FTP/FTPS.
 * Cada operación usa su propia conexión: es simple y suficiente para el
 * volumen del proyecto. Si más adelante hay muchas subidas simultáneas,
 * se puede cambiar por un pool de conexiones.
 *
 * @returns {Promise<Client>} Cliente ya autenticado.
 */
async function conectar() {
  // El primer argumento de Client es el timeout en milisegundos.
  const client = new Client(config.ftp.timeoutMs);

  // Log detallado del protocolo (solo si FTP_VERBOSE=true).
  client.ftp.verbose = config.ftp.verbose;

  try {
    await client.access({
      host: config.ftp.host,
      port: config.ftp.port,
      user: config.ftp.user,
      password: config.ftp.password,

      // secure=true -> FTPS explícito. false -> FTP plano (solo desarrollo).
      secure: config.ftp.secure,

      // Si tlsStrict=false se aceptan certificados autofirmados (desarrollo).
      // En producción debe ser true para validar el certificado real.
      secureOptions: { rejectUnauthorized: config.ftp.tlsStrict },
    });

    return client;
  } catch (error) {
    client.close();
    throw new StorageError(
      'FTP_CONNECT',
      `No se pudo conectar al servidor FTP ${config.ftp.host}:${config.ftp.port}`,
      error
    );
  }
}

/**
 * Sube un archivo al servidor FTP.
 *
 * @param {Buffer} buffer          Contenido del archivo (Multer lo entrega en memoria).
 * @param {import('./storage.contract').SaveOptions} opciones
 * @returns {Promise<import('./storage.contract').StoredFile>}
 */
async function save(buffer, { fileName, mimeType, folder }) {
  // 1. Calcular ruta relativa segura (sin acentos, sin espacios, sin "../").
  const storagePath = construirRutaRelativa(folder, fileName);

  // 2. Separar carpeta remota y nombre. Se usa path.posix porque FTP siempre
  //    trabaja con separadores "/", incluso si el backend corre en Windows.
  const carpetaRemota = path.posix.dirname(storagePath);
  const nombreRemoto = path.posix.basename(storagePath);

  const client = await conectar();

  try {
    // 3. Entrar (o crear) el directorio base del FTP. "/" es la raíz del usuario.
    await client.ensureDir(config.ftp.basePath);

    // 4. Crear la carpeta destino y entrar en ella.
    //    ensureDir("tareas/123") crea los niveles que falten y hace cd.
    await client.ensureDir(carpetaRemota);

    // 5. Subir el buffer como stream. Readable.from(buffer) envía el contenido
    //    completo sin escribir un archivo temporal en disco.
    await client.uploadFrom(Readable.from(buffer), nombreRemoto);
  } catch (error) {
    throw new StorageError(
      'FTP_UPLOAD',
      `No se pudo subir el archivo al FTP: ${storagePath}`,
      error
    );
  } finally {
    // 6. Cerrar siempre la conexión, haya éxito o error.
    client.close();
  }

  // 7. Devolver la información que el controlador guardará en Firestore.
  return {
    storagePath,
    url: getUrl(storagePath),
    fileName: nombreRemoto,
    size: buffer.length,
    mimeType,
  };
}

/**
 * Elimina un archivo del servidor FTP.
 * Se usa como compensación si la subida tuvo éxito pero Firestore falló.
 *
 * @param {string} storagePath Ruta relativa devuelta por save().
 */
async function remove(storagePath) {
  const client = await conectar();

  try {
    await client.ensureDir(config.ftp.basePath);
    await client.remove(storagePath);
  } catch (error) {
    // Si el archivo ya no existe en el servidor, no lo tratamos como error.
    if (error.code === 550) return;

    throw new StorageError(
      'FTP_DELETE',
      `No se pudo eliminar el archivo del FTP: ${storagePath}`,
      error
    );
  } finally {
    client.close();
  }
}

/**
 * Construye la URL HTTP canónica de un archivo almacenado en el FTP.
 * El servidor FTP no sirve esta URL por sí solo: la carpeta debe estar
 * expuesta por Express (FILES_STATIC_PATH) o por nginx, siempre validando
 * la firma. La API firma la URL al serializar (ver url-firmada.js).
 *
 * @param {string} storagePath Ruta relativa devuelta por save().
 * @returns {string}
 */
function getUrl(storagePath) {
  return construirUrl(config.filesBaseUrl, storagePath);
}

module.exports = {
  driver: 'ftp',
  save,
  remove,
  getUrl,
};
