// src/config/storage.config.js
/**
 * Configuración central del almacenamiento de archivos.
 *
 * Este es el ÚNICO lugar que lee las variables de entorno relacionadas con
 * archivos. Así, cuando pasemos de disco local a FTP/FTPS (y más adelante a
 * S3 en el despliegue), solo cambian las variables del .env, no el código
 * del controlador ni el de las rutas.
 */

const path = require('path');

// Carga el .env aunque este módulo se importe desde un script suelto
// (no solo desde index.js). dotenv no sobreescribe variables ya definidas.
require('dotenv').config();

// Raíz del backend (selerium-backend). Se usa para resolver rutas relativas
// sin depender del directorio desde el que se ejecute "node".
const BACKEND_ROOT = path.join(__dirname, '..', '..');

// Drivers que el adaptador sabe interpretar (s3 queda reservado para después).
const DRIVERS_VALIDOS = ['local', 'ftp', 's3'];

/**
 * Convierte una variable de entorno a booleano de forma tolerante.
 * Acepta: 1, true, yes, si, sí, on (sin distinguir mayúsculas).
 */
function aBooleano(valor, porDefecto = false) {
  if (valor === undefined || valor === '') return porDefecto;
  return ['1', 'true', 'yes', 'si', 'sí', 'on'].includes(String(valor).toLowerCase());
}

/**
 * Convierte una variable de entorno a entero positivo.
 * Si el valor no es válido, devuelve el valor por defecto.
 */
function aEntero(valor, porDefecto) {
  const numero = Number.parseInt(valor, 10);
  return Number.isFinite(numero) && numero > 0 ? numero : porDefecto;
}

/**
 * Resuelve una ruta: si es absoluta la deja igual; si es relativa la
 * interpreta desde la raíz del backend (no desde el cwd del proceso).
 */
function resolverRuta(valor, porDefecto) {
  const ruta = valor && valor.trim() ? valor.trim() : porDefecto;
  return path.isAbsolute(ruta) ? ruta : path.resolve(BACKEND_ROOT, ruta);
}

// Driver activo. Por defecto usamos disco local para poder desarrollar
// sin necesidad de tener el servidor FTP montado todavía.
const driver = (process.env.STORAGE_DRIVER || 'local').toLowerCase().trim();

const storageConfig = {
  driver,

  // URL base con la que el NAVEGADOR descarga los archivos (siempre HTTP).
  // FTP solo se usa entre el backend y el servidor de archivos, nunca en el front.
  filesBaseUrl: (process.env.FILES_BASE_URL || 'http://localhost:3000/files').replace(/\/+$/, ''),

  // Secreto con el que se firman las URLs de descarga. Si no se define uno
  // dedicado, se reutiliza JWT_SECRET (mínimo 32 caracteres).
  filesSigningSecret: process.env.FILES_SIGNING_SECRET || process.env.JWT_SECRET || '',

  // Vigencia de una URL firmada, en segundos (por defecto 1 hora).
  filesUrlTtlSeconds: aEntero(process.env.FILES_URL_TTL_SECONDS, 3600),

  // Carpeta física que Express publica en la ruta /files durante el desarrollo.
  // Con el driver local es la misma carpeta donde se guardan los archivos.
  // Con FTP, se puede apuntar a la carpeta del usuario FTP (ej. /srv/ftp/selerium)
  // siempre que el proceso de Node tenga permisos de lectura sobre ella.
  filesStaticPath: process.env.FILES_STATIC_PATH
    ? resolverRuta(process.env.FILES_STATIC_PATH)
    : resolverRuta(process.env.LOCAL_STORAGE_PATH, 'storage'),

  // Límite de tamaño por archivo (en MB). Multer lo aplica al recibir la petición.
  maxFileSizeMB: aEntero(process.env.MAX_FILE_SIZE_MB, 10),

  // ---- Driver local (disco de la máquina) ----
  local: {
    basePath: resolverRuta(process.env.LOCAL_STORAGE_PATH, 'storage'),
  },

  // ---- Driver FTP / FTPS ----
  ftp: {
    host: process.env.FTP_HOST || '127.0.0.1',
    port: aEntero(process.env.FTP_PORT, 21),
    user: process.env.FTP_USER || '',
    password: process.env.FTP_PASSWORD || '',

    // secure=true activa FTPS explícito (AUTH TLS sobre el puerto 21).
    // secure=false es FTP plano, solo recomendable en desarrollo local.
    secure: aBooleano(process.env.FTP_SECURE, false),

    // Si es true, el backend valida el certificado TLS del servidor FTP.
    // En desarrollo con certificado autofirmado debe quedarse en false;
    // en producción (Let's Encrypt o certificado corporativo) debe ser true.
    tlsStrict: aBooleano(process.env.FTP_TLS_STRICT, false),

    // Directorio raíz dentro del FTP. "/" es la raíz del usuario (chroot).
    basePath: process.env.FTP_BASE_PATH || '/',

    // Tiempo máximo para conectar/subir antes de lanzar un error (milisegundos).
    timeoutMs: aEntero(process.env.FTP_TIMEOUT_MS, 10000),

    // Log detallado del protocolo FTP. Útil para depurar; ruidoso en producción.
    verbose: aBooleano(process.env.FTP_VERBOSE, false),
  },
};

// ---------------------------------------------------------------------------
// Validaciones tempranas: es mejor que el servidor falle al arrancar a que
// descubramos un error de configuración a mitad de una subida de archivo.
// ---------------------------------------------------------------------------
if (!DRIVERS_VALIDOS.includes(storageConfig.driver)) {
  throw new Error(
    `STORAGE_DRIVER inválido: "${storageConfig.driver}". Valores permitidos: ${DRIVERS_VALIDOS.join(', ')}.`
  );
}

if (storageConfig.driver === 'ftp' && (!storageConfig.ftp.user || !storageConfig.ftp.password)) {
  throw new Error('El driver FTP requiere FTP_USER y FTP_PASSWORD definidos en el archivo .env.');
}

module.exports = storageConfig;
