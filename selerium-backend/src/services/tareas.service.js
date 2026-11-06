// src/services/tareas.service.js
/**
 * Lógica de negocio del módulo de tareas (asignaciones).
 *
 * Responsabilidades:
 *  - Crear, listar, consultar, actualizar y borrar lógicamente tareas.
 *  - Validar que el profesor sea dueño del curso/tarea.
 *  - Validar que el alumno esté inscrito en el curso de la tarea.
 *  - Enriquecer las tareas con el nombre del curso y del profesor.
 *
 * Los controladores NO hablan directamente con Firestore para este módulo:
 * llaman a estas funciones y convierten los ApiError en respuestas JSON.
 */

const { db } = require('../config/firebase');
const { ApiError } = require('../utils/api-error');
const { aISO, aMillis } = require('../utils/serializar');

// Nombres de colecciones en un solo lugar para evitar errores de escritura.
const COLECCIONES = Object.freeze({
  TAREAS: 'assignments',
  ENTREGAS: 'submissions',
  CURSOS: 'courses',
  INSCRIPCIONES: 'enrollments',
  USUARIOS: 'users',
});

// Firestore permite hasta 30 valores en una consulta con operador "in".
const LIMITE_IN_FIRESTORE = 30;

// Límites de validación de los campos de una tarea.
const MAX_TITULO = 200;
const MAX_DESCRIPCION = 5000;
const MAX_URL = 2048;

// ============================================================
// HELPERS GENERALES
// ============================================================

/**
 * Falla rápido si el servidor corre en MOCK_MODE (sin Firestore).
 * Las rutas de P1 necesitan persistencia real; es mejor devolver 503
 * que simular una tarea que luego no existe.
 */
function asegurarFirestore() {
  if (!db) {
    throw new ApiError(
      503,
      'Firestore no está disponible porque el servidor está en MOCK_MODE.',
      'FIRESTORE_UNAVAILABLE'
    );
  }
}

/**
 * Una entidad está visible si no fue borrada lógicamente.
 * Los documentos antiguos pueden no tener el campo isDeleted; se consideran visibles.
 */
function esVisible(datos) {
  return Boolean(datos) && datos.isDeleted !== true;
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

/**
 * Obtiene un documento por ID y lo devuelve plano: { id, ...data }.
 * Devuelve null si no existe.
 *
 * @param {string} coleccion
 * @param {string} id
 * @returns {Promise<Object|null>}
 */
async function obtenerDocumento(coleccion, id) {
  asegurarFirestore();
  if (!id) return null;

  const snap = await db.collection(coleccion).doc(id).get();
  if (!snap.exists) return null;

  // Se coloca el id al final para que no pueda ser sobrescrito por un campo del documento.
  return { ...snap.data(), id: snap.id };
}

/**
 * Devuelve la tarea interna (con fechas originales de Firestore) o null.
 * No filtra isDeleted: cada función decide si un documento borrado es válido.
 *
 * @param {string} tareaId
 * @returns {Promise<Object|null>}
 */
async function obtenerTareaInterna(tareaId) {
  return obtenerDocumento(COLECCIONES.TAREAS, tareaId);
}

/**
 * Obtiene un curso. Por defecto ignora los cursos borrados lógicamente.
 *
 * @param {string} courseId
 * @param {boolean} [incluirEliminados=false]
 * @returns {Promise<Object|null>}
 */
async function obtenerCurso(courseId, incluirEliminados = false) {
  const curso = await obtenerDocumento(COLECCIONES.CURSOS, courseId);
  if (!curso) return null;
  if (!incluirEliminados && !esVisible(curso)) return null;
  return curso;
}

/**
 * Obtiene un usuario visible (no borrado lógicamente) o null.
 *
 * @param {string} uid
 * @returns {Promise<Object|null>}
 */
async function obtenerUsuario(uid) {
  const usuario = await obtenerDocumento(COLECCIONES.USUARIOS, uid);
  if (!usuario || !esVisible(usuario)) return null;
  return usuario;
}

/**
 * Calificación máxima de una tarea. Si el dato falta o es inválido, usa 10.
 *
 * @param {Object} tarea
 * @returns {number}
 */
function maxScoreDe(tarea) {
  const valor = Number(tarea && tarea.maxScore);
  return Number.isFinite(valor) && valor > 0 ? valor : 10;
}

// ============================================================
// SERIALIZACIÓN
// ============================================================

/**
 * Convierte una tarea de Firestore en un objeto JSON estable para el frontend.
 *
 * @param {Object} tarea Documento plano con id.
 * @returns {Object}
 */
function serializarTarea(tarea) {
  return {
    id: tarea.id,
    courseId: tarea.courseId || null,
    teacherId: tarea.teacherId || null,
    title: tarea.title || '',
    description: tarea.description || '',
    dueDate: aISO(tarea.dueDate),
    maxScore: maxScoreDe(tarea),
    attachmentUrl: tarea.attachmentUrl || null,
    createdAt: aISO(tarea.createdAt),
    updatedAt: aISO(tarea.updatedAt),
    isDeleted: tarea.isDeleted === true,
  };
}

/**
 * Añade el nombre del curso y del profesor a una tarea serializada.
 * Usa cachés para no repetir lecturas al listar muchas tareas.
 *
 * @param {Object} tarea
 * @param {{cursos: Map, usuarios: Map}} cache
 * @returns {Promise<Object>}
 */
async function enriquecerTarea(tarea, cache) {
  if (!cache.cursos.has(tarea.courseId)) {
    cache.cursos.set(tarea.courseId, await obtenerCurso(tarea.courseId, true));
  }
  if (!cache.usuarios.has(tarea.teacherId)) {
    cache.usuarios.set(tarea.teacherId, await obtenerUsuario(tarea.teacherId));
  }

  const curso = cache.cursos.get(tarea.courseId);
  const profesor = cache.usuarios.get(tarea.teacherId);

  return {
    ...serializarTarea(tarea),
    courseName: curso ? curso.nombre || null : null,
    teacherName: profesor ? profesor.name || null : null,
  };
}

/**
 * Enriquece una lista completa de tareas compartiendo las mismas cachés.
 *
 * @param {Array<Object>} tareas
 * @returns {Promise<Array<Object>>}
 */
async function enriquecerTareas(tareas) {
  const cache = { cursos: new Map(), usuarios: new Map() };
  return Promise.all(tareas.map((tarea) => enriquecerTarea(tarea, cache)));
}

// ============================================================
// VALIDACIONES DE CAMPOS
// ============================================================

/** Valida y normaliza un texto obligatorio. */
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

/** Valida y normaliza un texto opcional. Devuelve '' si no se envía. */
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

/** Valida una fecha opcional. Devuelve Date, null si no se envía, o lanza 400. */
function fechaOpcional(valor, campo) {
  if (valor === undefined || valor === null || valor === '') return null;

  const fecha = valor instanceof Date ? valor : new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    throw new ApiError(
      400,
      `El campo "${campo}" no es una fecha válida. Usa formato ISO 8601.`,
      'VALIDATION_ERROR'
    );
  }
  return fecha;
}

/** Valida una calificación máxima positiva. */
function maxScoreValido(valor) {
  if (valor === undefined || valor === null || valor === '') return 10;

  const numero = typeof valor === 'number' ? valor : Number(valor);

  if (!Number.isFinite(numero) || numero <= 0 || numero > 1000) {
    throw new ApiError(
      400,
      'El campo "maxScore" debe ser un número mayor que 0 y menor o igual a 1000.',
      'VALIDATION_ERROR'
    );
  }
  return numero;
}

/** Valida una URL http/https opcional. */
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

// ============================================================
// INSCRIPCIONES Y PERMISOS
// ============================================================

/**
 * Comprueba si un alumno está dentro de los arreglos de estudiantes del curso.
 * Se mantiene por compatibilidad con el modelo de datos documentado
 * (courses.enrolledStudents), aunque los scripts usan "enrollments".
 *
 * @param {Object} curso
 * @param {string} studentId
 * @returns {boolean}
 */
function cursoContieneAlumno(curso, studentId) {
  const campos = ['enrolledStudents', 'students', 'alumnos'];

  return campos.some((campo) => {
    const lista = curso[campo];
    if (!Array.isArray(lista)) return false;

    return lista.some((item) => {
      if (typeof item === 'string') return item === studentId;
      if (!item || typeof item !== 'object') return false;

      return (
        item.uid === studentId ||
        item.id === studentId ||
        item.studentId === studentId ||
        item.alumnoId === studentId
      );
    });
  });
}

/**
 * Verifica que el alumno esté inscrito en el curso.
 * Lanza 403 si no lo está y 404 si el curso no existe.
 *
 * @param {string} studentId
 * @param {string} courseId
 * @returns {Promise<Object>} Curso validado.
 */
async function verificarInscripcionAlumno(studentId, courseId) {
  const curso = await obtenerCurso(courseId, true);

  if (!curso) {
    throw new ApiError(404, 'El curso de esta tarea no existe.', 'COURSE_NOT_FOUND');
  }

  if (!esVisible(curso)) {
    throw new ApiError(404, 'El curso de esta tarea ya no está disponible.', 'COURSE_DELETED');
  }

  // Primero se revisan los arreglos embebidos en el curso.
  if (cursoContieneAlumno(curso, studentId)) return curso;

  // Después se revisa la colección enrollments, que es la que usan los scripts.
  const snap = await db
    .collection(COLECCIONES.INSCRIPCIONES)
    .where('studentId', '==', studentId)
    .get();

  const inscrito = snap.docs.some((doc) => {
    const inscripcion = doc.data();
    return esVisible(inscripcion) && inscripcion.courseId === courseId;
  });

  if (!inscrito) {
    throw new ApiError(
      403,
      'No estás inscrito en el curso de esta tarea.',
      'NOT_ENROLLED'
    );
  }

  return curso;
}

/**
 * Verifica que el usuario sea dueño de la tarea.
 * Se usa para actualizar, eliminar, listar entregas y calificar.
 *
 * @param {string} tareaId
 * @param {{uid:string, role:string}} usuario
 * @returns {Promise<Object>} Tarea interna.
 */
async function verificarProfesorDuenoTarea(tareaId, usuario) {
  if (usuario.role !== 'teacher') {
    throw new ApiError(403, 'Solo un profesor puede realizar esta acción.', 'FORBIDDEN');
  }

  const tarea = await obtenerTareaInterna(tareaId);

  if (!tarea || !esVisible(tarea)) {
    throw new ApiError(404, 'Tarea no encontrada.', 'ASSIGNMENT_NOT_FOUND');
  }

  if (tarea.teacherId !== usuario.uid) {
    throw new ApiError(
      403,
      'No tienes permiso para administrar esta tarea.',
      'NOT_ASSIGNMENT_OWNER'
    );
  }

  return tarea;
}

/**
 * Verifica que el alumno pueda ver/entregar una tarea:
 * la tarea debe existir, no estar borrada y el alumno debe estar inscrito.
 *
 * @param {string} tareaId
 * @param {{uid:string, role:string}} usuario
 * @returns {Promise<Object>} Tarea interna.
 */
async function verificarAccesoAlumnoTarea(tareaId, usuario) {
  if (usuario.role !== 'student') {
    throw new ApiError(403, 'Solo un alumno puede realizar esta acción.', 'FORBIDDEN');
  }

  const tarea = await obtenerTareaInterna(tareaId);

  if (!tarea || !esVisible(tarea)) {
    throw new ApiError(404, 'Tarea no encontrada.', 'ASSIGNMENT_NOT_FOUND');
  }

  await verificarInscripcionAlumno(usuario.uid, tarea.courseId);

  return tarea;
}

/**
 * Verifica que el profesor imparta el curso donde quiere crear la tarea.
 * Los cursos antiguos sin profesorId se permiten para no bloquear la migración.
 *
 * @param {{uid:string, role:string, name?:string}} usuario
 * @param {string} courseId
 * @returns {Promise<Object>} Curso validado.
 */
async function verificarProfesorDuenoCurso(usuario, courseId) {
  if (usuario.role !== 'teacher') {
    throw new ApiError(403, 'Solo un profesor puede crear tareas.', 'FORBIDDEN');
  }

  const curso = await obtenerCurso(courseId, false);

  if (!curso) {
    throw new ApiError(404, 'Curso no encontrado.', 'COURSE_NOT_FOUND');
  }

  const propietarios = [curso.profesorId, curso.teacherId].filter(Boolean);

  // Si el curso no tiene profesor asignado, se permite continuar.
  // Se recomienda migrar esos cursos para que tengan profesorId.
  if (propietarios.length > 0) {
    const esDueno = propietarios.some((propietario) => {
      if (Array.isArray(propietario)) return propietario.includes(usuario.uid);
      return propietario === usuario.uid;
    });

    if (!esDueno) {
      throw new ApiError(
        403,
        'No puedes crear tareas en un curso que no impartes.',
        'NOT_COURSE_OWNER'
      );
    }
  }

  return curso;
}

// ============================================================
// CONSULTAS DE TAREAS
// ============================================================

/**
 * Devuelve los IDs de los cursos en los que está inscrito un alumno.
 * Combina la colección enrollments con los arreglos embebidos en courses.
 *
 * @param {string} studentId
 * @returns {Promise<string[]>}
 */
async function obtenerCourseIdsDelAlumno(studentId) {
  asegurarFirestore();

  const consultas = [
    // Colección usada por los scripts del proyecto.
    db.collection(COLECCIONES.INSCRIPCIONES).where('studentId', '==', studentId).get(),
    // Compatibilidad con el modelo documentado (arreglos dentro del curso).
    db
      .collection(COLECCIONES.CURSOS)
      .where('enrolledStudents', 'array-contains', studentId)
      .get()
      .catch(() => null),
    db
      .collection(COLECCIONES.CURSOS)
      .where('students', 'array-contains', studentId)
      .get()
      .catch(() => null),
  ];

  const [inscripciones, porEnrolled, porStudents] = await Promise.all(consultas);
  const courseIds = new Set();

  inscripciones.docs.forEach((doc) => {
    const inscripcion = doc.data();
    if (esVisible(inscripcion) && inscripcion.courseId) {
      courseIds.add(inscripcion.courseId);
    }
  });

  [porEnrolled, porStudents].forEach((snap) => {
    if (!snap) return;
    snap.docs.forEach((doc) => {
      const curso = { ...doc.data(), id: doc.id };
      if (esVisible(curso)) courseIds.add(doc.id);
    });
  });

  return [...courseIds];
}

/**
 * Consulta las tareas de una lista de cursos, respetando el límite de
 * 30 valores por consulta "in". Filtra las tareas borradas.
 *
 * @param {string[]} courseIds
 * @returns {Promise<Array<Object>>}
 */
async function consultarTareasPorCursos(courseIds) {
  asegurarFirestore();

  const idsUnicos = [...new Set(courseIds.filter(Boolean))];
  if (idsUnicos.length === 0) return [];

  const grupos = fragmentos(idsUnicos, LIMITE_IN_FIRESTORE);

  const snapshots = await Promise.all(
    grupos.map((grupo) =>
      db.collection(COLECCIONES.TAREAS).where('courseId', 'in', grupo).get()
    )
  );

  // Se usa un Map para eliminar duplicados si una tarea apareciera en dos grupos.
  const tareas = new Map();
  snapshots.forEach((snap) => {
    snap.docs.forEach((doc) => {
      const tarea = { ...doc.data(), id: doc.id };
      if (esVisible(tarea)) tareas.set(tarea.id, tarea);
    });
  });

  return [...tareas.values()];
}

/**
 * Lista las tareas de un profesor (las que él creó).
 *
 * @param {string} uid
 * @returns {Promise<Array<Object>>}
 */
async function listarTareasProfesor(uid) {
  asegurarFirestore();

  const snap = await db
    .collection(COLECCIONES.TAREAS)
    .where('teacherId', '==', uid)
    .get();

  const tareas = snap.docs
    .map((doc) => ({ ...doc.data(), id: doc.id }))
    .filter(esVisible)
    .sort((a, b) => (aMillis(b.createdAt) || 0) - (aMillis(a.createdAt) || 0));

  return enriquecerTareas(tareas);
}

/**
 * Lista las tareas de los cursos en los que está inscrito un alumno.
 * Se ordenan por fecha límite ascendente (las más próximas primero).
 *
 * @param {string} uid
 * @returns {Promise<Array<Object>>}
 */
async function listarTareasAlumno(uid) {
  const courseIds = await obtenerCourseIdsDelAlumno(uid);
  const tareas = await consultarTareasPorCursos(courseIds);

  tareas.sort((a, b) => {
    const fechaA = aMillis(a.dueDate) ?? Number.MAX_SAFE_INTEGER;
    const fechaB = aMillis(b.dueDate) ?? Number.MAX_SAFE_INTEGER;
    return fechaA - fechaB;
  });

  return enriquecerTareas(tareas);
}

/**
 * Lista tareas según el rol del usuario autenticado.
 *
 * @param {{uid:string, role:string}} usuario
 * @returns {Promise<Array<Object>>}
 */
async function listarTareas(usuario) {
  if (usuario.role === 'teacher') return listarTareasProfesor(usuario.uid);
  if (usuario.role === 'student') return listarTareasAlumno(usuario.uid);

  throw new ApiError(403, 'Rol no autorizado para consultar tareas.', 'FORBIDDEN');
}

// ============================================================
// CRUD DE TAREAS
// ============================================================

/**
 * Crea una tarea para un curso que el profesor imparte.
 *
 * @param {{uid:string, role:string, name?:string}} usuario
 * @param {Object} datos Body de la petición.
 * @returns {Promise<Object>} Tarea creada y enriquecida.
 */
async function crearTarea(usuario, datos = {}) {
  if (usuario.role !== 'teacher') {
    throw new ApiError(403, 'Solo un profesor puede crear tareas.', 'FORBIDDEN');
  }

  const courseId = textoRequerido(datos.courseId, 'courseId', 200);
  const title = textoRequerido(datos.title, 'title', MAX_TITULO);
  const description = textoOpcional(datos.description, 'description', MAX_DESCRIPCION);
  const dueDate = fechaOpcional(datos.dueDate, 'dueDate');
  const maxScore = maxScoreValido(datos.maxScore);
  const attachmentUrl = urlOpcional(datos.attachmentUrl, 'attachmentUrl');

  const curso = await verificarProfesorDuenoCurso(usuario, courseId);
  const ahora = new Date();

  const nuevaTarea = {
    courseId,
    teacherId: usuario.uid,
    title,
    description,
    dueDate,
    maxScore,
    attachmentUrl,
    isDeleted: false,
    createdAt: ahora,
    updatedAt: ahora,
  };

  const ref = db.collection(COLECCIONES.TAREAS).doc();
  await ref.set(nuevaTarea);

  // El nombre del profesor puede venir en el token; si no, se consulta Firestore.
  const profesor = usuario.name ? { name: usuario.name } : await obtenerUsuario(usuario.uid);

  return {
    ...serializarTarea({ ...nuevaTarea, id: ref.id }),
    courseName: curso.nombre || null,
    teacherName: profesor ? profesor.name || null : null,
  };
}

/**
 * Obtiene el detalle de una tarea si el usuario tiene acceso.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {string} tareaId
 * @returns {Promise<Object>} Tarea enriquecida.
 */
async function obtenerTarea(usuario, tareaId) {
  const tarea = await obtenerTareaInterna(tareaId);

  if (!tarea || !esVisible(tarea)) {
    throw new ApiError(404, 'Tarea no encontrada.', 'ASSIGNMENT_NOT_FOUND');
  }

  if (usuario.role === 'teacher') {
    if (tarea.teacherId !== usuario.uid) {
      throw new ApiError(
        403,
        'No tienes permiso para ver esta tarea.',
        'NOT_ASSIGNMENT_OWNER'
      );
    }
  } else if (usuario.role === 'student') {
    await verificarInscripcionAlumno(usuario.uid, tarea.courseId);
  } else {
    throw new ApiError(403, 'Rol no autorizado.', 'FORBIDDEN');
  }

  const cache = { cursos: new Map(), usuarios: new Map() };
  return enriquecerTarea(tarea, cache);
}

/**
 * Actualiza los campos editables de una tarea.
 * No se permite cambiar courseId ni teacherId.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {string} tareaId
 * @param {Object} cambios
 * @returns {Promise<Object>} Tarea actualizada.
 */
async function actualizarTarea(usuario, tareaId, cambios = {}) {
  const tarea = await verificarProfesorDuenoTarea(tareaId, usuario);

  // El curso y el profesor dueño son inmutables por ahora.
  if (cambios.courseId !== undefined && cambios.courseId !== tarea.courseId) {
    throw new ApiError(
      400,
      'No se puede cambiar el curso de una tarea.',
      'COURSE_IMMUTABLE'
    );
  }

  const patch = {};

  if (cambios.title !== undefined) {
    patch.title = textoRequerido(cambios.title, 'title', MAX_TITULO);
  }

  if (cambios.description !== undefined) {
    patch.description = textoOpcional(cambios.description, 'description', MAX_DESCRIPCION);
  }

  if (cambios.dueDate !== undefined) {
    patch.dueDate = fechaOpcional(cambios.dueDate, 'dueDate');
  }

  if (cambios.maxScore !== undefined) {
    patch.maxScore = maxScoreValido(cambios.maxScore);
  }

  if (cambios.attachmentUrl !== undefined) {
    patch.attachmentUrl = urlOpcional(cambios.attachmentUrl, 'attachmentUrl');
  }

  if (Object.keys(patch).length === 0) {
    throw new ApiError(
      400,
      'No se enviaron campos válidos para actualizar.',
      'VALIDATION_ERROR'
    );
  }

  patch.updatedAt = new Date();

  await db.collection(COLECCIONES.TAREAS).doc(tareaId).update(patch);

  const cache = { cursos: new Map(), usuarios: new Map() };
  return enriquecerTarea({ ...tarea, ...patch }, cache);
}

/**
 * Borrado lógico de una tarea. Las entregas y calificaciones se conservan
 * para no perder el historial académico.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {string} tareaId
 * @returns {Promise<{id:string, deletedAt:string|null}>}
 */
async function eliminarTarea(usuario, tareaId) {
  await verificarProfesorDuenoTarea(tareaId, usuario);

  const ahora = new Date();

  await db.collection(COLECCIONES.TAREAS).doc(tareaId).update({
    isDeleted: true,
    deletedAt: ahora,
    deletedBy: usuario.uid,
    updatedAt: ahora,
  });

  return { id: tareaId, deletedAt: aISO(ahora) };
}

/**
 * Obtiene una tarea para el flujo de entrega (validando que no esté borrada).
 *
 * @param {string} tareaId
 * @returns {Promise<Object>} Tarea interna.
 */
async function obtenerTareaParaEntrega(tareaId) {
  const tarea = await obtenerTareaInterna(tareaId);

  if (!tarea || !esVisible(tarea)) {
    throw new ApiError(404, 'La tarea no existe o fue eliminada.', 'ASSIGNMENT_NOT_FOUND');
  }

  return tarea;
}

module.exports = {
  COLECCIONES,
  asegurarFirestore,
  esVisible,
  obtenerDocumento,
  obtenerTareaInterna,
  obtenerCurso,
  obtenerUsuario,
  maxScoreDe,
  serializarTarea,
  verificarInscripcionAlumno,
  verificarProfesorDuenoTarea,
  verificarAccesoAlumnoTarea,
  verificarProfesorDuenoCurso,
  obtenerCourseIdsDelAlumno,
  listarTareas,
  crearTarea,
  obtenerTarea,
  actualizarTarea,
  eliminarTarea,
  obtenerTareaParaEntrega,
};
