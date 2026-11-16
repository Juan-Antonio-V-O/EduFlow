// src/services/entregas.service.js
/**
 * Lógica de negocio de las entregas (submissions), la calificación y el
 * historial de calificaciones.
 *
 * Una entrega pertenece a una tarea (assignments) y a un alumno (users).
 * Si el alumno vuelve a entregar, se actualiza el MISMO documento de
 * Firestore, se reinicia la calificación y se elimina el archivo anterior.
 */

const { db } = require('../config/firebase');
const { ApiError } = require('../utils/api-error');
const { aISO, aMillis } = require('../utils/serializar');
const { urlDeArchivo } = require('./storage/url-firmada');
const {
  COLECCIONES,
  asegurarFirestore,
  esVisible,
  obtenerDocumento,
  obtenerTareaInterna,
  obtenerCurso,
  obtenerUsuario,
  maxScoreDe,
} = require('./tareas.service');

// Límite del comentario que puede dejar el profesor al calificar.
const MAX_FEEDBACK = 2000;

// ============================================================
// SERIALIZACIÓN
// ============================================================

/**
 * Convierte una entrega de Firestore en un objeto JSON estable.
 *
 * @param {Object} entrega Documento plano con id.
 * @returns {Object}
 */
function serializarEntrega(entrega) {
  const grade = typeof entrega.grade === 'number' ? entrega.grade : null;
  const isLate = entrega.isLate === true;

  // Estado resumido para que el frontend no tenga que combinar campos.
  let status = 'submitted';
  if (grade !== null) status = 'graded';
  else if (isLate) status = 'late';

  return {
    id: entrega.id,
    assignmentId: entrega.assignmentId || null,
    studentId: entrega.studentId || null,
    // URL temporal firmada; el fileUrl guardado en Firestore no se expone.
    fileUrl: urlDeArchivo(entrega),
    storagePath: entrega.storagePath || null,
    fileName: entrega.fileName || null,
    mimeType: entrega.mimeType || null,
    size: typeof entrega.size === 'number' ? entrega.size : null,
    submittedAt: aISO(entrega.submittedAt),
    grade,
    feedback: entrega.feedback || '',
    gradedAt: aISO(entrega.gradedAt),
    gradedBy: entrega.gradedBy || null,
    isLate,
    status,
    isDeleted: entrega.isDeleted === true,
  };
}

/**
 * Añade los datos del alumno que hizo la entrega.
 * Se usa en la vista del profesor y al responder una calificación.
 *
 * @param {Object} entrega
 * @param {Map<string, Object|null>} [cacheUsuarios]
 * @returns {Promise<Object>}
 */
async function enriquecerEntregaConAlumno(entrega, cacheUsuarios = new Map()) {
  if (!cacheUsuarios.has(entrega.studentId)) {
    cacheUsuarios.set(entrega.studentId, await obtenerUsuario(entrega.studentId));
  }

  const alumno = cacheUsuarios.get(entrega.studentId);

  return {
    ...serializarEntrega(entrega),
    student: alumno
      ? {
          id: alumno.id,
          name: alumno.name || null,
          email: alumno.email || null,
          matricula: alumno.matricula || null,
        }
      : null,
    studentName: alumno ? alumno.name || null : null,
    studentEmail: alumno ? alumno.email || null : null,
    studentMatricula: alumno ? alumno.matricula || null : null,
  };
}

// ============================================================
// CONSULTAS DE ENTREGAS
// ============================================================

/**
 * Busca la entrega de un alumno para una tarea concreta.
 * Devuelve la más reciente si hubiera documentos duplicados por datos viejos.
 *
 * @param {string} tareaId
 * @param {string} studentId
 * @returns {Promise<Object|null>} Documento interno con id.
 */
async function buscarEntregaAlumno(tareaId, studentId) {
  asegurarFirestore();

  // Consulta de un solo campo para no requerir índices compuestos en Firestore.
  const snap = await db
    .collection(COLECCIONES.ENTREGAS)
    .where('assignmentId', '==', tareaId)
    .get();

  const entregas = snap.docs
    .map((doc) => ({ ...doc.data(), id: doc.id }))
    .filter((entrega) => esVisible(entrega) && entrega.studentId === studentId)
    .sort((a, b) => (aMillis(b.submittedAt) || 0) - (aMillis(a.submittedAt) || 0));

  return entregas[0] || null;
}

/**
 * Obtiene una entrega por ID. Devuelve null si no existe o está borrada.
 *
 * @param {string} entregaId
 * @returns {Promise<Object|null>}
 */
async function obtenerEntregaInterna(entregaId) {
  const entrega = await obtenerDocumento(COLECCIONES.ENTREGAS, entregaId);
  if (!entrega || !esVisible(entrega)) return null;
  return entrega;
}

/**
 * Lista todas las entregas visibles de un alumno (para su vista de tareas).
 *
 * @param {string} studentId
 * @returns {Promise<Array<Object>>}
 */
async function listarEntregasAlumno(studentId) {
  asegurarFirestore();

  const snap = await db
    .collection(COLECCIONES.ENTREGAS)
    .where('studentId', '==', studentId)
    .get();

  return snap.docs
    .map((doc) => ({ ...doc.data(), id: doc.id }))
    .filter(esVisible)
    .sort((a, b) => (aMillis(b.submittedAt) || 0) - (aMillis(a.submittedAt) || 0))
    .map(serializarEntrega);
}

/**
 * Devuelve la entrega de un alumno para una tarea, o null si aún no entregó.
 *
 * @param {string} tareaId
 * @param {string} studentId
 * @returns {Promise<Object|null>}
 */
async function obtenerMiEntrega(tareaId, studentId) {
  const entrega = await buscarEntregaAlumno(tareaId, studentId);
  return entrega ? serializarEntrega(entrega) : null;
}

/**
 * Lista las entregas de una tarea (vista del profesor), con los datos del alumno.
 *
 * @param {string} tareaId
 * @returns {Promise<Array<Object>>}
 */
async function listarEntregasDeTarea(tareaId) {
  asegurarFirestore();

  const snap = await db
    .collection(COLECCIONES.ENTREGAS)
    .where('assignmentId', '==', tareaId)
    .get();

  const entregas = snap.docs
    .map((doc) => ({ ...doc.data(), id: doc.id }))
    .filter(esVisible)
    .sort((a, b) => (aMillis(b.submittedAt) || 0) - (aMillis(a.submittedAt) || 0));

  const cacheUsuarios = new Map();
  return Promise.all(
    entregas.map((entrega) => enriquecerEntregaConAlumno(entrega, cacheUsuarios))
  );
}

// ============================================================
// REGISTRO / REENTREGA
// ============================================================

/**
 * Crea o actualiza la entrega de un alumno.
 *
 * En una reentrega:
 *  - Se conserva el ID original del documento.
 *  - Se reemplaza el archivo y sus metadatos.
 *  - Se reinician grade, feedback, gradedAt y gradedBy.
 *
 * @param {Object} params
 * @param {Object} params.tarea Tarea interna.
 * @param {string} params.alumnoId
 * @param {Object} params.archivo Archivo de Multer (req.file).
 * @param {Object} params.archivoGuardado Resultado de storage.save().
 * @returns {Promise<{entrega:Object, anterior:Object|null, esReentrega:boolean}>}
 */
async function registrarEntrega({ tarea, alumnoId, archivo, archivoGuardado }) {
  asegurarFirestore();

  const anterior = await buscarEntregaAlumno(tarea.id, alumnoId);
  const ahora = new Date();

  // Una entrega es tardía si se sube después de la fecha límite.
  const fechaLimite = aMillis(tarea.dueDate);
  const esTardia = fechaLimite !== null && ahora.getTime() > fechaLimite;

  const datos = {
    assignmentId: tarea.id,
    studentId: alumnoId,
    fileUrl: archivoGuardado.url,
    storagePath: archivoGuardado.storagePath,
    fileName: archivo.originalname,
    mimeType: archivo.mimetype || archivoGuardado.mimeType || null,
    size: archivo.size,
    submittedAt: ahora,
    updatedAt: ahora,
    // Al reentregar se limpia cualquier calificación anterior.
    grade: null,
    feedback: '',
    gradedAt: null,
    gradedBy: null,
    isLate: esTardia,
    isDeleted: false,
  };

  if (anterior) {
    // merge:true conserva campos extra. createdAt se mantiene (o se crea si
    // la entrega antigua venía de un script que no lo guardaba).
    await db
      .collection(COLECCIONES.ENTREGAS)
      .doc(anterior.id)
      .set({ ...datos, createdAt: anterior.createdAt || ahora }, { merge: true });

    return {
      entrega: serializarEntrega({ ...anterior, ...datos }),
      anterior,
      esReentrega: true,
    };
  }

  const ref = db.collection(COLECCIONES.ENTREGAS).doc();
  const nuevaEntrega = { ...datos, createdAt: ahora };

  await ref.set(nuevaEntrega);

  return {
    entrega: serializarEntrega({ ...nuevaEntrega, id: ref.id }),
    anterior: null,
    esReentrega: false,
  };
}

// ============================================================
// CALIFICACIÓN
// ============================================================

/**
 * Valida la nota contra la calificación máxima de la tarea.
 *
 * @param {*} valor
 * @param {number} maxScore
 * @returns {number}
 */
function validarNota(valor, maxScore) {
  const nota = typeof valor === 'number' ? valor : Number(valor);

  if (!Number.isFinite(nota)) {
    throw new ApiError(400, 'La calificación debe ser un número.', 'VALIDATION_ERROR');
  }

  if (nota < 0 || nota > maxScore) {
    throw new ApiError(
      400,
      `La calificación debe estar entre 0 y ${maxScore}.`,
      'VALIDATION_ERROR'
    );
  }

  return nota;
}

/**
 * Valida y normaliza el comentario del profesor.
 *
 * @param {*} valor
 * @returns {string}
 */
function validarFeedback(valor) {
  if (valor === undefined || valor === null) return '';

  if (typeof valor !== 'string') {
    throw new ApiError(400, 'El campo "feedback" debe ser texto.', 'VALIDATION_ERROR');
  }

  const texto = valor.trim();
  if (texto.length > MAX_FEEDBACK) {
    throw new ApiError(
      400,
      `El comentario no puede superar ${MAX_FEEDBACK} caracteres.`,
      'VALIDATION_ERROR'
    );
  }

  return texto;
}

/**
 * Aplica una calificación y un comentario a una entrega.
 *
 * @param {Object} params
 * @param {Object} params.entrega Entrega interna.
 * @param {Object} params.tarea Tarea interna (dueña de la entrega).
 * @param {*} params.grade
 * @param {*} params.feedback
 * @param {{uid:string, role:string}} params.usuario Profesor autenticado.
 * @returns {Promise<Object>} Entrega calificada y enriquecida con el alumno.
 */
async function calificarEntrega({ entrega, tarea, grade, feedback, usuario }) {
  if (usuario.role !== 'teacher') {
    throw new ApiError(403, 'Solo un profesor puede calificar entregas.', 'FORBIDDEN');
  }

  const maxScore = maxScoreDe(tarea);
  const nota = validarNota(grade, maxScore);
  const comentario = validarFeedback(feedback);

  const ahora = new Date();

  const cambios = {
    grade: nota,
    feedback: comentario,
    gradedAt: ahora,
    gradedBy: usuario.uid,
    updatedAt: ahora,
  };

  await db.collection(COLECCIONES.ENTREGAS).doc(entrega.id).update(cambios);

  return enriquecerEntregaConAlumno({ ...entrega, ...cambios });
}

// ============================================================
// HISTORIAL DE CALIFICACIONES
// ============================================================

/**
 * Devuelve el historial de calificaciones de un alumno y un resumen.
 *
 * Cada elemento incluye la tarea y el curso para que el frontend pueda
 * pintar la tabla sin hacer consultas adicionales. La nota se normaliza
 * a una escala de 10 para poder promediar tareas con distinto maxScore.
 *
 * @param {string} studentId
 * @returns {Promise<{calificaciones:Array<Object>, resumen:Object}>}
 */
async function listarCalificaciones(studentId) {
  asegurarFirestore();

  const snap = await db
    .collection(COLECCIONES.ENTREGAS)
    .where('studentId', '==', studentId)
    .get();

  // Solo se incluyen entregas visibles y ya calificadas.
  const entregas = snap.docs
    .map((doc) => ({ ...doc.data(), id: doc.id }))
    .filter((entrega) => esVisible(entrega) && typeof entrega.grade === 'number')
    .sort((a, b) => {
      const fechaA = aMillis(a.gradedAt) || aMillis(a.submittedAt) || 0;
      const fechaB = aMillis(b.gradedAt) || aMillis(b.submittedAt) || 0;
      return fechaB - fechaA;
    });

  const cacheTareas = new Map();
  const cacheCursos = new Map();

  const calificaciones = [];

  for (const entrega of entregas) {
    if (!cacheTareas.has(entrega.assignmentId)) {
      cacheTareas.set(entrega.assignmentId, await obtenerTareaInterna(entrega.assignmentId));
    }

    const tarea = cacheTareas.get(entrega.assignmentId);

    if (tarea && !cacheCursos.has(tarea.courseId)) {
      cacheCursos.set(tarea.courseId, await obtenerCurso(tarea.courseId, true));
    }

    const curso = tarea ? cacheCursos.get(tarea.courseId) : null;
    const maxScore = maxScoreDe(tarea);
    const gradeSobre10 =
      maxScore > 0 ? Number(((entrega.grade / maxScore) * 10).toFixed(2)) : null;

    calificaciones.push({
      ...serializarEntrega(entrega),
      assignmentTitle: tarea ? tarea.title || null : null,
      assignmentDeleted: !tarea || tarea.isDeleted === true,
      courseId: tarea ? tarea.courseId || null : null,
      courseName: curso ? curso.nombre || null : null,
      maxScore,
      gradeSobre10,
    });
  }

  // ---- Resumen general y por curso (siempre sobre escala de 10) ----
  const notas = calificaciones
    .map((item) => item.gradeSobre10)
    .filter((nota) => typeof nota === 'number');

  const promedioSobre10 = notas.length
    ? Number((notas.reduce((suma, nota) => suma + nota, 0) / notas.length).toFixed(2))
    : null;

  const porCursoMap = new Map();

  calificaciones.forEach((item) => {
    const clave = item.courseId || 'sin-curso';

    if (!porCursoMap.has(clave)) {
      porCursoMap.set(clave, {
        courseId: item.courseId,
        courseName: item.courseName,
        total: 0,
        conNota: 0,
        suma: 0,
      });
    }

    const grupo = porCursoMap.get(clave);
    grupo.total += 1;

    if (typeof item.gradeSobre10 === 'number') {
      grupo.conNota += 1;
      grupo.suma += item.gradeSobre10;
    }
  });

  const porCurso = [...porCursoMap.values()].map((grupo) => ({
    courseId: grupo.courseId,
    courseName: grupo.courseName,
    total: grupo.total,
    promedioSobre10: grupo.conNota
      ? Number((grupo.suma / grupo.conNota).toFixed(2))
      : null,
  }));

  return {
    calificaciones,
    resumen: {
      total: calificaciones.length,
      promedioSobre10,
      porCurso,
    },
  };
}

module.exports = {
  serializarEntrega,
  buscarEntregaAlumno,
  obtenerEntregaInterna,
  listarEntregasAlumno,
  obtenerMiEntrega,
  listarEntregasDeTarea,
  registrarEntrega,
  calificarEntrega,
  listarCalificaciones,
};
