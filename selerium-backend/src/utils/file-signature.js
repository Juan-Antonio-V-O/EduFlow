// src/utils/file-signature.js
/**
 * Validación de la firma real (magic bytes) de los archivos subidos.
 *
 * `fileFilter.middleware.js` solo comprueba el MIME que declara el cliente.
 * Este módulo lee el contenido y verifica que coincida con ese MIME antes de
 * guardarlo en disco o subirlo por FTP.
 *
 * Además de la firma, se exige que la extensión del nombre original
 * corresponda al tipo declarado. Así un PNG válido no puede guardarse como
 * ".html" y ser servido luego con un Content-Type ejecutable.
 *
 * Formatos soportados (los mismos de fileFilter.middleware.js):
 *  - Imágenes: jpg, png, webp, gif, bmp, tiff.
 *  - Documentos: pdf, doc, docx, xls, xlsx, ppt, pptx, txt.
 *  - Audio/video: mp3, wav, mp4, mov, avi.
 *  - Comprimidos: zip, rar.
 */

const path = require('path');
const { TextDecoder } = require('util');

const CODIGO_ERROR = 'INVALID_FILE_CONTENT';

/**
 * Reglas por MIME declarado:
 *  - tipos: firmas aceptadas por detectarTipo().
 *  - extensiones: extensiones válidas para ese MIME.
 *  - ooxml: si es un documento Office moderno, carpeta que debe existir
 *    dentro del ZIP.
 */
const REGLAS = Object.freeze({
  'image/jpeg': { tipos: ['jpg'], extensiones: ['.jpg', '.jpeg'] },
  'image/png': { tipos: ['png'], extensiones: ['.png'] },
  'image/webp': { tipos: ['webp'], extensiones: ['.webp'] },
  'image/gif': { tipos: ['gif'], extensiones: ['.gif'] },
  'image/bmp': { tipos: ['bmp'], extensiones: ['.bmp'] },
  'image/tiff': { tipos: ['tiff'], extensiones: ['.tif', '.tiff'] },

  'application/pdf': { tipos: ['pdf'], extensiones: ['.pdf'] },
  'application/msword': { tipos: ['doc'], extensiones: ['.doc'] },
  'application/vnd.ms-excel': { tipos: ['xls'], extensiones: ['.xls'] },
  'application/vnd.ms-powerpoint': { tipos: ['ppt'], extensiones: ['.ppt'] },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    tipos: ['zip'],
    extensiones: ['.docx'],
    ooxml: 'docx',
  },
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': {
    tipos: ['zip'],
    extensiones: ['.xlsx'],
    ooxml: 'xlsx',
  },
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': {
    tipos: ['zip'],
    extensiones: ['.pptx'],
    ooxml: 'pptx',
  },
  'text/plain': { tipos: ['txt'], extensiones: ['.txt'] },

  'audio/mpeg': { tipos: ['mp3'], extensiones: ['.mp3'] },
  'audio/wav': { tipos: ['wav'], extensiones: ['.wav'] },
  'video/mp4': { tipos: ['mp4'], extensiones: ['.mp4'] },
  'video/quicktime': { tipos: ['mov'], extensiones: ['.mov'] },
  'video/x-msvideo': { tipos: ['avi'], extensiones: ['.avi'] },

  'application/zip': { tipos: ['zip'], extensiones: ['.zip'] },
  'application/x-rar-compressed': { tipos: ['rar'], extensiones: ['.rar'] },
});

const FIRMA_OLE2 = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
const FIRMA_RAR4 = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00];
const FIRMA_RAR5 = [0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00];

/**
 * Crea un error que el manejador global convierte en 400.
 *
 * @param {string} mensaje
 * @param {string} detalle Código interno para logs/diagnóstico.
 * @returns {Error}
 */
function crearError(mensaje, detalle) {
  const error = new Error(mensaje);
  error.code = CODIGO_ERROR;
  error.status = 400;
  error.detalle = detalle;
  return error;
}

function empiezaCon(buffer, bytes, offset = 0) {
  if (buffer.length < offset + bytes.length) return false;

  for (let i = 0; i < bytes.length; i += 1) {
    if (buffer[offset + i] !== bytes[i]) return false;
  }

  return true;
}

function esAscii(buffer, texto, offset = 0) {
  if (buffer.length < offset + texto.length) return false;
  return buffer.toString('ascii', offset, offset + texto.length) === texto;
}

/**
 * Detecta contenedores RIFF (WebP, WAV y AVI comparten cabecera).
 *
 * @param {Buffer} buffer
 * @returns {'webp'|'wav'|'avi'|null}
 */
function detectarRiff(buffer) {
  if (buffer.length < 12 || !esAscii(buffer, 'RIFF')) return null;

  const formato = buffer.toString('ascii', 8, 12);

  if (formato === 'WEBP') return 'webp';
  if (formato === 'WAVE') return 'wav';
  if (formato === 'AVI ') return 'avi';

  return null;
}

/**
 * Distingue DOC, XLS y PPT dentro de un contenedor OLE2.
 *
 * Los nombres de los streams se guardan en UTF-16LE dentro del directorio
 * del contenedor. Buscarlos es suficiente para separar los tres formatos.
 *
 * @param {Buffer} buffer
 * @returns {'doc'|'xls'|'ppt'|'ole2'|null}
 */
function detectarOle2(buffer) {
  if (!empiezaCon(buffer, FIRMA_OLE2)) return null;

  const contieneUtf16 = (texto) => buffer.includes(Buffer.from(texto, 'utf16le'));

  if (contieneUtf16('WordDocument')) return 'doc';
  if (contieneUtf16('Workbook') || contieneUtf16('Book')) return 'xls';
  if (contieneUtf16('PowerPoint Document')) return 'ppt';

  // Cabecera OLE2 válida, pero sin un stream reconocible.
  return 'ole2';
}

/**
 * Detecta MP4/MOV por la caja "ftyp" (ISO BMFF).
 *
 * @param {Buffer} buffer
 * @returns {'mp4'|'mov'|null}
 */
function detectarIsoBmff(buffer) {
  const limite = Math.min(buffer.length - 8, 64);

  for (let i = 0; i <= limite; i += 1) {
    if (buffer.toString('ascii', i, i + 4) === 'ftyp') {
      const marca = buffer.toString('ascii', i + 4, i + 8);
      return marca === 'qt  ' ? 'mov' : 'mp4';
    }
  }

  return null;
}

/**
 * Detecta MP3 por ID3 o por el sync de una trama MPEG.
 *
 * @param {Buffer} buffer
 * @returns {boolean}
 */
function esMp3(buffer) {
  if (esAscii(buffer, 'ID3')) return true;

  // Se revisan los primeros 4 KB por si hay etiquetas ID3v2 antes de la trama.
  const limite = Math.min(buffer.length - 4, 4096);

  for (let i = 0; i <= limite; i += 1) {
    if (buffer[i] !== 0xff || (buffer[i + 1] & 0xe0) !== 0xe0) continue;

    const version = (buffer[i + 1] >> 3) & 0x03;
    const layer = (buffer[i + 1] >> 1) & 0x03;
    const bitrate = (buffer[i + 2] >> 4) & 0x0f;
    const sampleRate = (buffer[i + 2] >> 2) & 0x03;

    // Se descartan combinaciones reservadas o imposibles.
    if (version !== 1 && layer !== 0 && bitrate !== 0 && bitrate !== 15 && sampleRate !== 3) {
      return true;
    }
  }

  return false;
}

/**
 * Lee los nombres de las entradas del directorio central de un ZIP.
 * Se usa para validar que un .docx/.xlsx/.pptx contiene las carpetas que
 * corresponden a su tipo, sin descomprimir el archivo.
 *
 * @param {Buffer} buffer
 * @returns {string[]|null} Nombres de archivo, o null si el ZIP es inválido.
 */
function leerEntradasZip(buffer) {
  if (buffer.length < 22) return null;

  // El EOCD puede estar seguido de un comentario de hasta 65535 bytes.
  const desde = Math.max(0, buffer.length - 22 - 0xffff);
  let eocd = -1;

  for (let i = buffer.length - 22; i >= desde; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }

  if (eocd === -1) return null;

  const totalEntradas = buffer.readUInt16LE(eocd + 10);
  const offsetDirectorio = buffer.readUInt32LE(eocd + 16);

  if (offsetDirectorio >= buffer.length) return null;

  const nombres = [];
  let posicion = offsetDirectorio;

  for (let i = 0; i < totalEntradas; i += 1) {
    if (posicion + 46 > buffer.length || buffer.readUInt32LE(posicion) !== 0x02014b50) {
      return null;
    }

    const nombreLen = buffer.readUInt16LE(posicion + 28);
    const extraLen = buffer.readUInt16LE(posicion + 30);
    const comentarioLen = buffer.readUInt16LE(posicion + 32);
    const inicioNombre = posicion + 46;
    const finNombre = inicioNombre + nombreLen;

    if (finNombre > buffer.length) return null;

    nombres.push(buffer.toString('utf8', inicioNombre, finNombre));
    posicion = finNombre + extraLen + comentarioLen;
  }

  return nombres;
}

/**
 * Comprueba que un ZIP contiene la estructura mínima de un documento OOXML.
 *
 * @param {string[]} entradas
 * @param {'docx'|'xlsx'|'pptx'} tipo
 * @returns {boolean}
 */
function esOoxmlValido(entradas, tipo) {
  if (!Array.isArray(entradas)) return false;

  const archivos = new Set(entradas);
  if (!archivos.has('[Content_Types].xml')) return false;

  const principal = {
    docx: 'word/document.xml',
    xlsx: 'xl/workbook.xml',
    pptx: 'ppt/presentation.xml',
  }[tipo];

  return Boolean(principal && archivos.has(principal));
}

/**
 * Comprueba que el buffer sea texto UTF-8 razonable (sin NUL ni controles).
 *
 * @param {Buffer} buffer
 * @returns {boolean}
 */
function esTextoPlano(buffer) {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch (error) {
    return false;
  }

  for (let i = 0; i < buffer.length; i += 1) {
    const byte = buffer[i];

    if (byte === 0x00) return false;
    // Se permiten tabulador, salto de línea, form feed y retorno de carro.
    if (byte < 0x20 && ![0x09, 0x0a, 0x0c, 0x0d].includes(byte)) return false;
  }

  return true;
}

/**
 * Detecta el tipo real a partir de la firma del contenido.
 *
 * @param {Buffer} buffer
 * @returns {string|null} jpg, png, pdf, doc, xls, ppt, mp4, txt...
 */
function detectarTipo(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return null;

  // Imágenes con firma propia.
  if (empiezaCon(buffer, [0xff, 0xd8, 0xff])) return 'jpg';
  if (empiezaCon(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (esAscii(buffer, 'GIF87a') || esAscii(buffer, 'GIF89a')) return 'gif';
  if (empiezaCon(buffer, [0x42, 0x4d])) return 'bmp';
  if (
    empiezaCon(buffer, [0x49, 0x49, 0x2a, 0x00]) ||
    empiezaCon(buffer, [0x4d, 0x4d, 0x00, 0x2a])
  ) {
    return 'tiff';
  }

  // WebP, WAV y AVI.
  const riff = detectarRiff(buffer);
  if (riff) return riff;

  // PDF.
  if (esAscii(buffer, '%PDF-')) return 'pdf';

  // DOC, XLS y PPT (contenedor OLE2).
  if (empiezaCon(buffer, FIRMA_OLE2)) return detectarOle2(buffer);

  // MP4 y MOV.
  const bmff = detectarIsoBmff(buffer);
  if (bmff) return bmff;

  // ZIP, DOCX, XLSX y PPTX.
  if (
    empiezaCon(buffer, [0x50, 0x4b, 0x03, 0x04]) ||
    empiezaCon(buffer, [0x50, 0x4b, 0x05, 0x06]) ||
    empiezaCon(buffer, [0x50, 0x4b, 0x07, 0x08])
  ) {
    return 'zip';
  }

  // RAR.
  if (empiezaCon(buffer, FIRMA_RAR4) || empiezaCon(buffer, FIRMA_RAR5)) return 'rar';

  // MP3.
  if (esMp3(buffer)) return 'mp3';

  // Texto plano: último recurso, para archivos sin firma binaria.
  if (esTextoPlano(buffer)) return 'txt';

  return null;
}

/**
 * Valida el contenido real de un archivo de Multer antes de guardarlo.
 *
 * @param {Object} archivo req.file de Multer (memoryStorage).
 * @param {Buffer} archivo.buffer
 * @param {string} archivo.mimetype
 * @param {string} archivo.originalname
 * @returns {{tipo:string, mimetype:string, extension:string}}
 * @throws {Error} con code INVALID_FILE_CONTENT y status 400.
 */
function validarContenidoArchivo(archivo) {
  if (!archivo || !Buffer.isBuffer(archivo.buffer) || archivo.buffer.length === 0) {
    throw crearError('El archivo está vacío o no se pudo leer.', 'BUFFER_INVALIDO');
  }

  const mimetype = String(archivo.mimetype || '').split(';')[0].trim().toLowerCase();
  const regla = REGLAS[mimetype];

  if (!regla) {
    throw crearError('Tipo de archivo no permitido.', 'MIME_NO_PERMITIDO');
  }

  const extension = path.extname(String(archivo.originalname || '')).toLowerCase();

  if (!regla.extensiones.includes(extension)) {
    throw crearError(
      `La extensión "${extension || '(sin extensión)'}" no corresponde al tipo de archivo declarado.`,
      'EXTENSION_INVALIDA'
    );
  }

  const tipo = detectarTipo(archivo.buffer);

  if (!tipo || !regla.tipos.includes(tipo)) {
    throw crearError(
      'El contenido del archivo no coincide con el tipo declarado o el archivo está dañado.',
      'FIRMA_INVALIDA'
    );
  }

  // En ZIP se valida además el directorio central (no basta con "PK").
  let entradasZip = null;

  if (tipo === 'zip') {
    entradasZip = leerEntradasZip(archivo.buffer);

    if (!entradasZip) {
      throw crearError(
        'El archivo comprimido está dañado o no es un ZIP válido.',
        'ZIP_INVALIDO'
      );
    }
  }

  if (regla.ooxml && !esOoxmlValido(entradasZip, regla.ooxml)) {
    throw crearError(
      'El archivo no es un documento de Office válido.',
      'OOXML_INVALIDO'
    );
  }

  return { tipo, mimetype, extension };
}

module.exports = {
  CODIGO_ERROR,
  REGLAS,
  detectarTipo,
  validarContenidoArchivo,
};
