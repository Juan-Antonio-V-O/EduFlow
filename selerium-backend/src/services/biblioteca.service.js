// src/services/biblioteca.service.js
/**
 * Lógica de negocio del módulo de biblioteca (recursos de apoyo).
 *
 * Responsabilidades:
 *  - Crear recursos con archivo propio o con una URL externa (nunca ambos).
 *  - Listar recursos según el rol: el alumno ve los de sus cursos y el
 *    profesor ve los que él subió.
 *  - Validar que el profesor imparta el curso antes de subir o eliminar.
 *  - Enriquecer cada recurso con el nombre del curso y del profesor.
 *  - Aplicar borrado lógico (isDeleted: true) sin perder el historial.
 *
 * Los controladores no hablan directamente con Firestore: llaman a estas
 * funciones y convierten los ApiError en respuestas JSON uniformes.
 */

const { db } = require('../config/firebase');
const { ApiError } = require('../utils/api-error');
const { aISO, aMillis } = require('../utils/serializar');
const { urlDeArchivo } = require('./storage/url-firmada');
const { allowedMimes } = require('../middlewares/fileFilter.middleware');
const {
  COLECCIONES,
  asegurarFirestore,
  esVisible,
  obtenerDocumento,
  obtenerCurso,
  obtenerUsuario,
  obtenerCourseIdsDelAlumno,
  verificarInscripcionAlumno,
  verificarProfesorDuenoCurso,
} = require('./tareas.service');

// Colección usada por los scripts del proyecto (crearBiblioteca.js y
// implementarBorradoLogico.js). Se mantiene el nombre para no romper datos.
const COLECCION_BIBLIOTECA = 'libraryResources';

// Firestore permite hasta 30 valores en una consulta con operador "in".
const LIMITE_IN_FIRESTORE = 30;

// Límites de validación de los campos de un recurso.
const MAX_TITULO = 200;
const MAX_DESCRIPCION = 5000;
const MAX_URL = 2048;
const MAX_TIPO = 50;
const MAX_FORMATO = 20;
const MAX_NOMBRE_ARCHIVO = 255;

// Tipos de recurso usados por los datos existentes (libro, apunte, video).
// Si no se envía "type", se usa "apunte" para conservar compatibilidad.
const TIPO_POR_DEFECTO = 'apunte';

// Traducción de los MIME permitidos a una etiqueta corta de formato.
// Se usa para que el frontend pueda filtrar por "pdf", "docx", "mp4", etc.
const FORMATOS_POR_MIME = Object.freeze({
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/tiff': 'tiff',
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'text/plain': 'txt',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/x-msvideo': 'avi',
  'application/zip': 'zip',
  'application/x-rar-compressed': 'rar',
});

// ============================================================
// HELPERS GENERALES
// ============================================================

/**
 * Normaliza texto para búsquedas y comparaciones:
 * quita acentos, convierte a minúsculas y recorta espacios.
 *
 * @param {*} valor
 * @returns {string}
 */
function normalizarTexto(valor) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

/**
 * Express puede entregar un parámetro repetido como arreglo.
 * Para los filtros se usa el primer valor, que es el comportamiento habitual.
 *
 * @param {*} valor
 * @returns {*}
 */
function primerValor(valor) {
  return Array.isArray(valor) ? valor[0] : valor;
}

/**
 * Divide una lista en fragmentos del tamaño indicado.
 * Se usa para respetar el límite de 30 valores del operador "in".
 *
 * @param {Array} lista
 * @param {number} tamano
 * @returns {Array<Array>}
 */
function fragmentos(lista, tamano) {
  const resultado = [];
  for (let i = 0; i < lista.length; i += tamano) {
    resultado.push(lista.slice(i, i + tamano));
  }
  return resultado;
}

// ============================================================
// VALIDACIONES DE CAMPOS
// ============================================================

/**
 * Valida y normaliza un texto obligatorio.
 *
 * @param {*} valor
 * @param {string} campo
 * @param {number} maxLongitud
 * @returns {string}
 */
function textoRequerido(valor, campo, maxLongitud) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw new ApiError(400, `El campo "${campo}" es obligatorio.`, 'VALIDATION_ERROR');
  }

  const texto = valor.trim();
  if (texto.length > maxLongitud) {
    throw new ApiError(
      400,
      `El campo "${campo}" no puede superar ${maxLongitud} caracteres.`,
      'VALIDATION_ERROR'
    );
  }
  return texto;
}

/**
 * Valida y normaliza un texto opcional.
 *
 * @param {*} valor
 * @param {string} campo
 * @param {number} maxLongitud
 * @param {string} [porDefecto='']
 * @returns {string}
 */
function textoOpcional(valor, campo, maxLongitud, porDefecto = '') {
  if (valor === undefined || valor === null) return porDefecto;

  if (typeof valor !== 'string') {
    throw new ApiError(400, `El campo "${campo}" debe ser texto.`, 'VALIDATION_ERROR');
  }

  const texto = valor.trim();
  if (texto.length > maxLongitud) {
    throw new ApiError(
      400,
      `El campo "${campo}" no puede superar ${maxLongitud} caracteres.`,
      'VALIDATION_ERROR'
    );
  }
  return texto;
}

/**
 * Valida una URL http/https opcional.
 *
 * @param {*} valor
 * @param {string} campo
 * @returns {string|null}
 */
function urlOpcional(valor, campo) {
  if (valor === undefined || valor === null || valor === '') return null;

  if (typeof valor !== 'string' || valor.length > MAX_URL) {
    throw new ApiError(400, `El campo "${campo}" no es una URL válida.`, 'VALIDATION_ERROR');
  }

  try {
    const url = new URL(valor);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new Error('Protocolo no permitido');
    }
    return url.toString();
  } catch (error) {
    throw new ApiError(
      400,
      `El campo "${campo}" debe ser una URL http o https válida.`,
      'VALIDATION_ERROR'
    );
  }
}

/**
 * Valida un MIME opcional contra la misma lista exacta que usa Multer.
 * Se usa cuando el recurso es una URL externa y el cliente informa su tipo.
 *
 * @param {*} valor
 * @returns {string|null}
 */
function mimeOpcional(valor) {
  if (valor === undefined || valor === null || valor === '') return null;

  if (typeof valor !== 'string') {
    throw new ApiError(400, 'El campo "mimeType" debe ser texto.', 'VALIDATION_ERROR');
  }

  // Algunos navegadores envían "text/plain; charset=utf-8"; se ignora el charset.
  const mime = valor.split(';')[0].trim().toLowerCase();

  if (!allowedMimes.includes(mime)) {
    throw new ApiError(
      400,
      'El tipo de archivo indicado no está permitido.',
      'INVALID_FILE_TYPE'
    );
  }

  return mime;
}

/**
 * Valida un tamaño opcional en bytes para recursos externos.
 *
 * @param {*} valor
 * @returns {number|null}
 */
function tamanoOpcional(valor) {
  if (valor === undefined || valor === null || valor === '') return null;

  const numero = typeof valor === 'number' ? valor : Number(valor);

  if (!Number.isInteger(numero) || numero < 0) {
    throw new ApiError(
      400,
      'El campo "size" debe ser un número entero de bytes mayor o igual a 0.',
      'VALIDATION_ERROR'
    );
  }

  return numero;
}

/**
 * Valida una etiqueta de formato opcional (pdf, docx, mp4, enlace...).
 *
 * @param {*} valor
 * @returns {string|null}
 */
function formatoOpcional(valor) {
  if (valor === undefined || valor === null || valor === '') return null;

  if (typeof valor !== 'string') {
    throw new ApiError(400, 'El campo "format" debe ser texto.', 'VALIDATION_ERROR');
  }

  const formato = valor.trim().toLowerCase();
  if (!/^[a-z0-9._-]{1,20}$/.test(formato) || formato.length > MAX_FORMATO) {
    throw new ApiError(
      400,
      'El campo "format" solo admite letras, números, puntos, guiones y guiones bajos.',
      'VALIDATION_ERROR'
    );
  }

  return formato;
}

/**
 * Obtiene el formato corto a partir de un MIME permitido.
 *
 * @param {string} mimeType
 * @returns {string|null}
 */
function formatoDesdeMime(mimeType) {
  if (!mimeType) return null;
  if (FORMATOS_POR_MIME[mimeType]) return FORMATOS_POR_MIME[mimeType];

  // Respaldo para tipos que se agreguen a la lista permitida en el futuro.
  if (mimeType.startsWith('image/')) return 'imagen';
  if (mimeType.startsWith('audio/')) return 'audio';
  if (mimeType.startsWith('video/')) return 'video';
  return null;
}

/**
 * Obtiene la extensión de un nombre de archivo, sin el punto.
 *
 * @param {string} nombre
 * @returns {string|null}
 */
function formatoDesdeNombre(nombre) {
  if (!nombre || typeof nombre !== 'string') return null;

  const partes = nombre.split('.');
  if (partes.length < 2) return null;

  const extension = partes.pop().trim().toLowerCase();
  return /^[a-z0-9]{1,10}$/.test(extension) ? extension : null;
}

/**
 * Obtiene el formato a partir de la ruta de una URL externa.
 * Ejemplo: https://sitio.com/material/guia.PDF?x=1 -> "pdf".
 *
 * @param {string} url
 * @returns {string|null}
 */
function formatoDesdeUrl(url) {
  try {
    const ruta = decodeURIComponent(new URL(url).pathname);
    return formatoDesdeNombre(ruta);
  } catch (error) {
    return null;
  }
}

/**
 * Intenta obtener un nombre legible desde la última parte de una URL.
 *
 * @param {string} url
 * @returns {string|null}
 */
function nombreDesdeUrl(url) {
  try {
    const ruta = decodeURIComponent(new URL(url).pathname);
    const nombre = ruta.split('/').filter(Boolean).pop() || '';
    return nombre ? nombre.slice(0, MAX_NOMBRE_ARCHIVO) : null;
  } catch (error) {
    return null;
  }
}

/**
 * Determina la etiqueta de formato de un recurso.
 *
 * Prioriza el valor guardado y, si falta (documentos antiguos), lo deduce del
 * MIME o de la URL. Los enlaces externos sin extensión quedan como "enlace".
 *
 * @param {Object} recurso
 * @returns {string|null}
 */
function formatoDeRecurso(recurso) {
  if (!recurso) return null;

  return (
    recurso.format ||
    formatoDesdeMime(recurso.mimeType) ||
    formatoDesdeUrl(recurso.fileUrl || '') ||
    (recurso.fileUrl && !recurso.storagePath ? 'enlace' : null)
  );
}

// ============================================================
// SERIALIZACIÓN
// ============================================================

/**
 * Convierte un recurso de Firestore en un objeto JSON estable para el frontend.
 *
 * @param {Object} recurso Documento plano con id.
 * @returns {Object}
 */
function serializarRecurso(recurso) {
  return {
    id: recurso.id,
    title: recurso.title || '',
    description: recurso.description || '',
    type: recurso.type || TIPO_POR_DEFECTO,
    courseId: recurso.courseId || null,
    uploadedBy: recurso.uploadedBy || recurso.teacherId || null,
    // URL temporal firmada para archivos propios; los enlaces externos se
    // conservan tal cual.
    fileUrl: urlDeArchivo(recurso),
    coverUrl: recurso.coverUrl || null,
    storagePath: recurso.storagePath || null,
    fileName: recurso.fileName || null,
    mimeType: recurso.mimeType || null,
    size: typeof recurso.size === 'number' ? recurso.size : null,
    format: formatoDeRecurso(recurso),
    createdAt: aISO(recurso.createdAt),
    updatedAt: aISO(recurso.updatedAt),
    isDeleted: recurso.isDeleted === true,
  };
}

/**
 * Añade el nombre del curso y del profesor que subió el recurso.
 * Usa cachés para no repetir lecturas al listar muchos recursos.
 *
 * @param {Object} recurso
 * @param {{cursos: Map, usuarios: Map}} cache
 * @returns {Promise<Object>}
 */
async function enriquecerRecurso(recurso, cache) {
  const courseId = recurso.courseId || null;
  const uploadedBy = recurso.uploadedBy || recurso.teacherId || null;

  if (!cache.cursos.has(courseId)) {
    cache.cursos.set(courseId, courseId ? await obtenerCurso(courseId, true) : null);
  }
  if (!cache.usuarios.has(uploadedBy)) {
    cache.usuarios.set(uploadedBy, uploadedBy ? await obtenerUsuario(uploadedBy) : null);
  }

  const curso = cache.cursos.get(courseId);
  const profesor = cache.usuarios.get(uploadedBy);

  return {
    ...serializarRecurso(recurso),
    courseName: curso ? curso.nombre || curso.name || null : null,
    courseSubject: curso ? curso.asignatura || curso.subject || null : null,
    teacherName: profesor ? profesor.name || null : null,
  };
}

/**
 * Aplica los filtros de tipo/formato/búsqueda y enriquece la lista.
 *
 * La búsqueda se hace en memoria porque Firestore no ofrece búsqueda de
 * texto completo y los catálogos de biblioteca suelen ser pequeños.
 *
 * @param {Array<Object>} recursos
 * @param {Object} filtros Filtros ya normalizados.
 * @returns {Promise<Array<Object>>}
 */
async function filtrarYEnriquecer(recursos, filtros) {
  // Los filtros de campos simples se aplican antes de leer cursos/usuarios.
  let seleccionados = recursos.filter((recurso) => {
    if (filtros.type && normalizarTexto(recurso.type) !== filtros.type) return false;
    if (filtros.format) {
      const formato = formatoDeRecurso(recurso);
      if (normalizarTexto(formato) !== filtros.format) return false;
    }
    return true;
  });

  const cache = { cursos: new Map(), usuarios: new Map() };
  let enriquecidos = await Promise.all(
    seleccionados.map((recurso) => enriquecerRecurso(recurso, cache))
  );

  if (filtros.search) {
    const consulta = normalizarTexto(filtros.search);

    enriquecidos = enriquecidos.filter((recurso) => {
      const texto = [
        recurso.title,
        recurso.description,
        recurso.type,
        recurso.format,
        recurso.courseName,
        recurso.courseSubject,
        recurso.teacherName,
      ].join(' ');

      return normalizarTexto(texto).includes(consulta);
    });
  }

  // Los recursos más recientes aparecen primero.
  enriquecidos.sort((a, b) => {
    const fechaA = aMillis(a.createdAt) || 0;
    const fechaB = aMillis(b.createdAt) || 0;
    return fechaB - fechaA;
  });

  return enriquecidos;
}

/**
 * Valida y normaliza los filtros recibidos por query string.
 *
 * @param {Object} filtros
 * @returns {{courseId: string|null, type: string|null, format: string|null, search: string|null}}
 */
function normalizarFiltros(filtros = {}) {
  /**
   * Convierte un filtro de texto a minúsculas y trata "all"/"todos"
   * como ausencia de filtro, que es lo que usan los selects del frontend.
   *
   * @param {*} valor
   * @param {string} campo
   * @param {number} maxLongitud
   * @param {boolean} [minusculas=true] Los IDs de curso distinguen mayúsculas.
   * @returns {string|null}
   */
  function filtroSimple(valor, campo, maxLongitud, minusculas = true) {
    const texto = textoOpcional(primerValor(valor), campo, maxLongitud).trim();
    const comparable = normalizarTexto(texto);

    if (!comparable || comparable === 'all' || comparable === 'todos') return null;
    return minusculas ? comparable : texto;
  }

  const search = textoOpcional(primerValor(filtros.search), 'search', 200);

  return {
    // courseId no se pasa a minúsculas: Firestore distingue mayúsculas.
    courseId: filtroSimple(filtros.courseId, 'courseId', 200, false),
    type: filtroSimple(filtros.type, 'type', MAX_TIPO),
    format: filtroSimple(filtros.format, 'format', MAX_FORMATO),
    search: search.trim() || null,
  };
}

/**
 * Verifica la propiedad del curso con mensajes propios de biblioteca.
 *
 * Reutiliza la validación de P1 (misma regla y mismos códigos) pero evita
 * responder "No puedes crear tareas..." cuando la acción es subir, listar,
 * ver o eliminar un recurso.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {string} courseId
 * @param {string} accion Texto para el mensaje, por ejemplo "subir recursos".
 * @returns {Promise<Object>} Curso validado.
 */
async function verificarProfesorDuenoCursoBiblioteca(usuario, courseId, accion) {
  try {
    return await verificarProfesorDuenoCurso(usuario, courseId);
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_COURSE_OWNER') {
      throw new ApiError(
        403,
        `No puedes ${accion} en un curso que no impartes.`,
        'NOT_COURSE_OWNER'
      );
    }

    if (error instanceof ApiError && error.code === 'FORBIDDEN') {
      throw new ApiError(
        403,
        'Solo un profesor puede administrar la biblioteca.',
        'FORBIDDEN'
      );
    }

    throw error;
  }
}

/**
 * Verifica la inscripción del alumno con mensajes propios de biblioteca.
 * Mantiene el mismo código NOT_ENROLLED de P1.
 *
 * @param {string} studentId
 * @param {string} courseId
 * @returns {Promise<Object>} Curso validado.
 */
async function verificarInscripcionAlumnoBiblioteca(studentId, courseId) {
  try {
    return await verificarInscripcionAlumno(studentId, courseId);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.code === 'NOT_ENROLLED') {
        throw new ApiError(
          403,
          'No estás inscrito en el curso de este recurso.',
          'NOT_ENROLLED'
        );
      }

      if (error.code === 'COURSE_NOT_FOUND') {
        throw new ApiError(
          404,
          'El curso de este recurso no existe.',
          'COURSE_NOT_FOUND'
        );
      }

      if (error.code === 'COURSE_DELETED') {
        throw new ApiError(
          404,
          'El curso de este recurso ya no está disponible.',
          'COURSE_DELETED'
        );
      }
    }

    throw error;
  }
}

// ============================================================
// CONSULTAS
// ============================================================

/**
 * Consulta los recursos de una lista de cursos, respetando el límite de
 * 30 valores por consulta "in". Filtra los recursos borrados lógicamente.
 *
 * @param {string[]} courseIds
 * @returns {Promise<Array<Object>>}
 */
async function consultarRecursosPorCursos(courseIds) {
  asegurarFirestore();

  const idsUnicos = [...new Set(courseIds.filter(Boolean))];
  if (idsUnicos.length === 0) return [];

  const grupos = fragmentos(idsUnicos, LIMITE_IN_FIRESTORE);

  const snapshots = await Promise.all(
    grupos.map((grupo) =>
      db.collection(COLECCION_BIBLIOTECA).where('courseId', 'in', grupo).get()
    )
  );

  // Se usa un Map para eliminar duplicados si un recurso apareciera en dos grupos.
  const recursos = new Map();
  snapshots.forEach((snap) => {
    snap.docs.forEach((doc) => {
      const recurso = { ...doc.data(), id: doc.id };
      if (esVisible(recurso)) recursos.set(recurso.id, recurso);
    });
  });

  return [...recursos.values()];
}

/**
 * Lista los recursos que el profesor ha subido.
 * Si se filtra por curso, primero se valida que el profesor lo imparta.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {Object} filtros
 * @returns {Promise<Array<Object>>}
 */
async function listarRecursosProfesor(usuario, filtros) {
  asegurarFirestore();

  if (filtros.courseId) {
    await verificarProfesorDuenoCursoBiblioteca(
      usuario,
      filtros.courseId,
      'consultar recursos'
    );
  }

  // Se consultan los dos nombres de campo usados por versiones anteriores.
  const [porUploadedBy, porTeacherId] = await Promise.all([
    db.collection(COLECCION_BIBLIOTECA).where('uploadedBy', '==', usuario.uid).get(),
    db
      .collection(COLECCION_BIBLIOTECA)
      .where('teacherId', '==', usuario.uid)
      .get()
      .catch(() => null),
  ]);

  const recursos = new Map();
  [porUploadedBy, porTeacherId].forEach((snap) => {
    if (!snap) return;
    snap.docs.forEach((doc) => {
      const recurso = { ...doc.data(), id: doc.id };
      if (esVisible(recurso)) recursos.set(recurso.id, recurso);
    });
  });

  let lista = [...recursos.values()];

  if (filtros.courseId) {
    lista = lista.filter((recurso) => recurso.courseId === filtros.courseId);
  }

  return filtrarYEnriquecer(lista, filtros);
}

/**
 * Lista los recursos de los cursos en los que está inscrito un alumno.
 * Si se filtra por curso, se valida la inscripción en ese curso concreto.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {Object} filtros
 * @returns {Promise<Array<Object>>}
 */
async function listarRecursosAlumno(usuario, filtros) {
  asegurarFirestore();

  let courseIds;

  if (filtros.courseId) {
    await verificarInscripcionAlumnoBiblioteca(usuario.uid, filtros.courseId);
    courseIds = [filtros.courseId];
  } else {
    courseIds = await obtenerCourseIdsDelAlumno(usuario.uid);
  }

  const recursos = await consultarRecursosPorCursos(courseIds);
  return filtrarYEnriquecer(recursos, filtros);
}

/**
 * Lista recursos según el rol del usuario autenticado.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {Object} [filtros] Query string de la petición.
 * @returns {Promise<Array<Object>>}
 */
async function listarRecursos(usuario, filtros = {}) {
  const filtrosNormalizados = normalizarFiltros(filtros);

  if (usuario.role === 'teacher') {
    return listarRecursosProfesor(usuario, filtrosNormalizados);
  }

  if (usuario.role === 'student') {
    return listarRecursosAlumno(usuario, filtrosNormalizados);
  }

  throw new ApiError(403, 'Rol no autorizado para consultar la biblioteca.', 'FORBIDDEN');
}

// ============================================================
// CREACIÓN
// ============================================================

/**
 * Valida los datos de un recurso nuevo antes de tocar el almacenamiento.
 *
 * Se separa de crearRecurso() para que el controlador pueda subir el archivo
 * con la carpeta correcta (biblioteca/<courseId>) y, si Firestore falla,
 * eliminar el archivo recién guardado.
 *
 * Reglas:
 *  - Se envía un archivo (Multer) o una fileUrl externa, nunca ambos.
 *  - El profesor debe impartir el curso indicado.
 *
 * @param {{uid:string, role:string, name?:string}} usuario
 * @param {Object} datos Body de la petición.
 * @param {Object|null} [archivo] Archivo de Multer (req.file).
 * @returns {Promise<Object>} Datos normalizados listos para guardar.
 */
async function prepararCreacion(usuario, datos = {}, archivo = null) {
  if (usuario.role !== 'teacher') {
    throw new ApiError(403, 'Solo un profesor puede subir recursos a la biblioteca.', 'FORBIDDEN');
  }

  const courseId = textoRequerido(datos.courseId, 'courseId', 200);
  const title = textoRequerido(datos.title, 'title', MAX_TITULO);
  const description = textoOpcional(datos.description, 'description', MAX_DESCRIPCION);
  const coverUrl = urlOpcional(datos.coverUrl, 'coverUrl');
  const fileUrl = urlOpcional(datos.fileUrl, 'fileUrl');

  // Un recurso puede ser un archivo propio o un enlace externo, pero no ambos.
  if (archivo && fileUrl) {
    throw new ApiError(
      400,
      'Envía un archivo o una fileUrl externa, pero no ambos.',
      'FILE_AND_URL_EXCLUSIVE'
    );
  }

  if (!archivo && !fileUrl) {
    throw new ApiError(
      400,
      'Debes adjuntar un archivo en el campo "archivo" o enviar una "fileUrl".',
      'FILE_OR_URL_REQUIRED'
    );
  }

  // Tipo pedagógico: libro, apunte, video, audio, etc.
  const tipoEnviado = textoOpcional(datos.type, 'type', MAX_TIPO);
  let type = normalizarTexto(tipoEnviado) || null;

  let mimeType = null;
  let size = null;
  let format = null;
  let fileName = null;

  if (archivo) {
    // Multer validó el MIME declarado y fileContent.middleware.js comprobó
    // la firma real; se vuelve a comprobar por defensa ante cambios futuros.
    mimeType = String(archivo.mimetype || '').split(';')[0].trim().toLowerCase() || null;

    if (mimeType && !allowedMimes.includes(mimeType)) {
      throw new ApiError(
        400,
        'El tipo de archivo no está permitido.',
        'INVALID_FILE_TYPE'
      );
    }

    size = Number.isFinite(archivo.size) ? archivo.size : null;
    fileName = textoOpcional(archivo.originalname, 'archivo', MAX_NOMBRE_ARCHIVO) || null;
    format = formatoDesdeMime(mimeType) || formatoDesdeNombre(fileName);
  } else {
    // Recurso externo: MIME y tamaño son opcionales porque el backend no
    // descarga la URL; solo guarda los metadatos que el cliente conozca.
    mimeType = mimeOpcional(datos.mimeType);
    size = tamanoOpcional(datos.size);
    fileName =
      textoOpcional(datos.fileName, 'fileName', MAX_NOMBRE_ARCHIVO) ||
      nombreDesdeUrl(fileUrl);
    format =
      formatoOpcional(datos.format) ||
      formatoDesdeMime(mimeType) ||
      formatoDesdeUrl(fileUrl);
  }

  // Si no se indicó tipo, se infiere de los archivos multimedia.
  if (!type) {
    if (mimeType && mimeType.startsWith('video/')) type = 'video';
    else if (mimeType && mimeType.startsWith('audio/')) type = 'audio';
    else type = TIPO_POR_DEFECTO;
  }

  if (!format) format = archivo ? 'archivo' : 'enlace';

  // La comprobación de propiedad del curso se hace antes de subir el archivo.
  const curso = await verificarProfesorDuenoCursoBiblioteca(
    usuario,
    courseId,
    'subir recursos'
  );

  return {
    courseId,
    curso,
    title,
    description,
    type,
    // En una subida propia, la URL final la devuelve el almacenamiento.
    fileUrl: archivo ? null : fileUrl,
    coverUrl,
    fileName,
    mimeType,
    size,
    format,
  };
}

/**
 * Guarda el recurso en Firestore.
 *
 * @param {{uid:string, role:string, name?:string}} usuario
 * @param {Object} preparado Resultado de prepararCreacion().
 * @param {Object|null} [archivoGuardado] Resultado de storage.save().
 * @returns {Promise<Object>} Recurso creado y enriquecido.
 */
async function crearRecurso(usuario, preparado, archivoGuardado = null) {
  asegurarFirestore();

  const ahora = new Date();

  const recurso = {
    title: preparado.title,
    description: preparado.description,
    type: preparado.type,
    courseId: preparado.courseId,
    uploadedBy: usuario.uid,
    // Si hubo subida, se usa la URL HTTP calculada por el adaptador.
    fileUrl: archivoGuardado ? archivoGuardado.url : preparado.fileUrl,
    coverUrl: preparado.coverUrl,
    storagePath: archivoGuardado ? archivoGuardado.storagePath : null,
    // fileName es el nombre original para mostrar; storedFileName es el
    // nombre saneado que realmente quedó en el almacenamiento.
    fileName:
      preparado.fileName ||
      (archivoGuardado ? archivoGuardado.fileName : null),
    storedFileName: archivoGuardado ? archivoGuardado.fileName : null,
    mimeType: archivoGuardado
      ? archivoGuardado.mimeType
      : preparado.mimeType,
    size: archivoGuardado ? archivoGuardado.size : preparado.size,
    format: preparado.format,
    isDeleted: false,
    createdAt: ahora,
    updatedAt: ahora,
  };

  const ref = db.collection(COLECCION_BIBLIOTECA).doc();
  await ref.set(recurso);

  // El nombre del profesor puede venir en el token; si no, se consulta Firestore.
  const profesor = usuario.name ? { name: usuario.name } : await obtenerUsuario(usuario.uid);
  const curso = preparado.curso;

  return {
    ...serializarRecurso({ ...recurso, id: ref.id }),
    courseName: curso ? curso.nombre || curso.name || null : null,
    courseSubject: curso ? curso.asignatura || curso.subject || null : null,
    teacherName: profesor ? profesor.name || null : null,
  };
}

// ============================================================
// DETALLE Y BORRADO
// ============================================================

/**
 * Obtiene el detalle de un recurso si el usuario tiene acceso.
 *
 * - Profesor: debe ser quien lo subió o el dueño actual del curso.
 * - Alumno: debe estar inscrito en el curso del recurso.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {string} recursoId
 * @returns {Promise<Object>} Recurso enriquecido.
 */
async function obtenerRecurso(usuario, recursoId) {
  asegurarFirestore();

  const recurso = await obtenerDocumento(COLECCION_BIBLIOTECA, recursoId);

  if (!recurso || !esVisible(recurso)) {
    throw new ApiError(404, 'Recurso no encontrado.', 'RESOURCE_NOT_FOUND');
  }

  if (usuario.role === 'teacher') {
    const esUploader = [recurso.uploadedBy, recurso.teacherId].includes(usuario.uid);

    if (!esUploader) {
      if (!recurso.courseId) {
        throw new ApiError(
          403,
          'No tienes permiso para ver este recurso.',
          'NOT_RESOURCE_OWNER'
        );
      }

      await verificarProfesorDuenoCursoBiblioteca(
        usuario,
        recurso.courseId,
        'ver este recurso'
      );
    }
  } else if (usuario.role === 'student') {
    if (!recurso.courseId) {
      throw new ApiError(
        404,
        'El recurso no tiene un curso asociado.',
        'RESOURCE_COURSE_MISSING'
      );
    }

    await verificarInscripcionAlumnoBiblioteca(usuario.uid, recurso.courseId);
  } else {
    throw new ApiError(403, 'Rol no autorizado.', 'FORBIDDEN');
  }

  const cache = { cursos: new Map(), usuarios: new Map() };
  return enriquecerRecurso(recurso, cache);
}

/**
 * Borrado lógico de un recurso. El profesor debe impartir el curso del recurso.
 * El archivo físico se elimina en el controlador, después de actualizar
 * Firestore, para no dejar el documento apuntando a un archivo inexistente
 * si la actualización falla.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {string} recursoId
 * @returns {Promise<{id:string, deletedAt:string|null, storagePath:string|null}>}
 */
async function eliminarRecurso(usuario, recursoId) {
  if (usuario.role !== 'teacher') {
    throw new ApiError(403, 'Solo un profesor puede eliminar recursos.', 'FORBIDDEN');
  }

  asegurarFirestore();

  const recurso = await obtenerDocumento(COLECCION_BIBLIOTECA, recursoId);

  if (!recurso || !esVisible(recurso)) {
    throw new ApiError(404, 'Recurso no encontrado.', 'RESOURCE_NOT_FOUND');
  }

  if (recurso.courseId) {
    // Valida que el profesor imparta el curso (o que el curso no tenga
    // profesor asignado, caso legacy que el helper permite migrar).
    await verificarProfesorDuenoCursoBiblioteca(
      usuario,
      recurso.courseId,
      'eliminar recursos'
    );
  } else {
    // Respaldo para documentos antiguos sin courseId.
    const esUploader = [recurso.uploadedBy, recurso.teacherId].includes(usuario.uid);
    if (!esUploader) {
      throw new ApiError(
        403,
        'No tienes permiso para eliminar este recurso.',
        'NOT_RESOURCE_OWNER'
      );
    }
  }

  const ahora = new Date();

  await db.collection(COLECCION_BIBLIOTECA).doc(recursoId).update({
    isDeleted: true,
    deletedAt: ahora,
    deletedBy: usuario.uid,
    updatedAt: ahora,
  });

  return {
    id: recursoId,
    deletedAt: aISO(ahora),
    storagePath: recurso.storagePath || null,
  };
}

module.exports = {
  COLECCION_BIBLIOTECA,
  prepararCreacion,
  crearRecurso,
  listarRecursos,
  obtenerRecurso,
  eliminarRecurso,
};
