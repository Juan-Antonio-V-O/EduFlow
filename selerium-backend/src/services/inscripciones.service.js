// src/services/inscripciones.service.js
/**
 * Lógica de negocio del módulo de inscripciones.
 *
 * Una inscripción relaciona a un alumno (`users.role === "student"`) con un
 * curso. Se guarda en la colección "enrollments":
 *
 *  - courseId: string
 *  - studentId: string
 *  - grade: number|null
 *  - attendance: number|null
 *  - isDeleted: boolean (borrado lógico)
 *  - createdAt / updatedAt: Timestamp
 *  - enrolledBy / updatedBy: string (UID del profesor que gestionó)
 *  - deletedAt / deletedBy: Timestamp | string (solo si se desinscribió)
 *
 * Reglas:
 *  - Solo el profesor propietario del curso puede listar, inscribir y
 *    desinscribir alumnos.
 *  - No se crean duplicados activos: si ya existe una inscripción activa se
 *    responde 409; si existe una borrada lógicamente se reactiva.
 *  - Desinscribir es un borrado lógico. El documento se conserva para no
 *    perder el historial de calificaciones.
 *  - Los arreglos embebidos antiguos (`courses.enrolledStudents`, `students`,
 *    `alumnos`) se limpian al desinscribir para que el alumno no siga viendo
 *    el curso por una vía legacy.
 */

const { db } = require('../config/firebase');
const { ApiError } = require('../utils/api-error');
const { aISO } = require('../utils/serializar');
const { verificarProfesorDuenoCurso } = require('./cursos.service');

const COLECCIONES = Object.freeze({
  CURSOS: 'courses',
  INSCRIPCIONES: 'enrollments',
  USUARIOS: 'users',
});

// Firestore permite 500 documentos por getAll; se usa un margen menor.
const LIMITE_GET_ALL = 300;

// Campos donde los datos antiguos guardaban alumnos dentro del curso.
const CAMPOS_EMBEBIDOS = ['enrolledStudents', 'students', 'alumnos'];

// ============================================================
// HELPERS GENERALES
// ============================================================

/**
 * Falla rápido si no hay Firestore (MOCK_MODE). Las inscripciones necesitan
 * persistencia real; es preferible un 503 a simular una inscripción.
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
 * Una inscripción o usuario está visible si no fue borrado lógicamente.
 *
 * @param {Object} datos
 * @returns {boolean}
 */
function esVisible(datos) {
  return Boolean(datos) && datos.isDeleted !== true;
}

/**
 * Divide una lista en fragmentos del tamaño indicado.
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
 * Valida un texto obligatorio y lo devuelve sin espacios externos.
 *
 * @param {*} valor
 * @param {string} campo
 * @returns {string}
 */
function textoRequerido(valor, campo) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw new ApiError(
      400,
      `El campo "${campo}" es obligatorio.`,
      'VALIDATION_ERROR'
    );
  }

  return valor.trim();
}

// ============================================================
// ALUMNOS Y ARREGLOS EMBEBIDOS
// ============================================================

/**
 * Devuelve el UID de un elemento de un arreglo embebido de alumnos.
 * Los datos antiguos pueden guardar strings o mapas con distintos nombres.
 *
 * @param {*} item
 * @returns {string|null}
 */
function idDeAlumnoEmbebido(item) {
  if (typeof item === 'string') return item || null;
  if (!item || typeof item !== 'object') return null;

  const id = item.uid || item.id || item.studentId || item.alumnoId;
  return typeof id === 'string' && id ? id : null;
}

/**
 * Extrae los UIDs de alumnos guardados dentro del documento del curso.
 *
 * @param {Object} curso
 * @returns {string[]}
 */
function idsAlumnosEmbebidos(curso) {
  const ids = new Set();

  CAMPOS_EMBEBIDOS.forEach((campo) => {
    const lista = curso[campo];
    if (!Array.isArray(lista)) return;

    lista.forEach((item) => {
      const id = idDeAlumnoEmbebido(item);
      if (id) ids.add(id);
    });
  });

  return [...ids];
}

/**
 * Construye el patch necesario para quitar a un alumno de los arreglos
 * embebidos del curso. Devuelve {} si el alumno no está en ninguno.
 *
 * @param {Object} curso
 * @param {string} studentId
 * @param {Date} ahora
 * @returns {Object}
 */
function patchSinAlumnoEmbebido(curso, studentId, ahora) {
  const patch = {};

  CAMPOS_EMBEBIDOS.forEach((campo) => {
    const lista = curso[campo];
    if (!Array.isArray(lista)) return;

    const filtrada = lista.filter(
      (item) => idDeAlumnoEmbebido(item) !== studentId
    );

    if (filtrada.length !== lista.length) {
      patch[campo] = filtrada;
    }
  });

  if (Object.keys(patch).length > 0) {
    patch.updatedAt = ahora;
  }

  return patch;
}

/**
 * Busca un alumno por UID, correo o matrícula.
 * Se exige exactamente uno de los tres identificadores.
 *
 * @param {Object} datos Body de la petición.
 * @returns {Promise<Object>} Usuario con id.
 */
async function resolverAlumno(datos = {}) {
  const identificadores = ['studentId', 'email', 'matricula'].filter(
    (campo) => datos[campo] !== undefined && datos[campo] !== null && datos[campo] !== ''
  );

  if (identificadores.length === 0) {
    throw new ApiError(
      400,
      'Debes enviar "studentId", "email" o "matricula" para identificar al alumno.',
      'VALIDATION_ERROR'
    );
  }

  if (identificadores.length > 1) {
    throw new ApiError(
      400,
      'Envía solo un identificador del alumno: "studentId", "email" o "matricula".',
      'VALIDATION_ERROR'
    );
  }

  asegurarFirestore();

  const campo = identificadores[0];
  const valor = textoRequerido(datos[campo], campo);
  let usuario = null;

  if (campo === 'studentId') {
    const snap = await db.collection(COLECCIONES.USUARIOS).doc(valor).get();
    if (snap.exists) usuario = { ...snap.data(), id: snap.id };
  } else {
    // El correo se guarda en minúsculas; la matrícula, en mayúsculas.
    const normalizado = campo === 'email' ? valor.toLowerCase() : valor.toUpperCase();
    const snap = await db
      .collection(COLECCIONES.USUARIOS)
      .where(campo, '==', normalizado)
      .limit(1)
      .get();

    if (!snap.empty) {
      const doc = snap.docs[0];
      usuario = { ...doc.data(), id: doc.id };
    }
  }

  if (!usuario || !esVisible(usuario)) {
    throw new ApiError(404, 'Alumno no encontrado.', 'STUDENT_NOT_FOUND');
  }

  if (usuario.role !== 'student') {
    throw new ApiError(
      400,
      'El usuario indicado no tiene rol de alumno.',
      'INVALID_STUDENT_ROLE'
    );
  }

  return usuario;
}

/**
 * Obtiene los usuarios de una lista de UIDs en lotes.
 *
 * @param {string[]} ids
 * @returns {Promise<Map<string, Object>>}
 */
async function obtenerAlumnosPorIds(ids) {
  const unicos = [...new Set(ids.filter(Boolean))];
  if (unicos.length === 0) return new Map();

  const grupos = fragmentos(unicos, LIMITE_GET_ALL);
  const snapshots = await Promise.all(
    grupos.map((grupo) =>
      db.getAll(
        ...grupo.map((studentId) =>
          db.collection(COLECCIONES.USUARIOS).doc(studentId)
        )
      )
    )
  );

  const alumnos = new Map();

  snapshots.forEach((lista) => {
    lista.forEach((snap) => {
      if (!snap.exists) return;

      const alumno = { ...snap.data(), id: snap.id };
      if (esVisible(alumno)) alumnos.set(snap.id, alumno);
    });
  });

  return alumnos;
}

// ============================================================
// SERIALIZACIÓN
// ============================================================

/**
 * Convierte un usuario en los datos públicos que ve el profesor.
 *
 * @param {Object|null} alumno
 * @returns {Object|null}
 */
function serializarAlumno(alumno) {
  if (!alumno) return null;

  return {
    id: alumno.id,
    name: typeof alumno.name === 'string' ? alumno.name : '',
    email: typeof alumno.email === 'string' ? alumno.email : '',
    matricula: typeof alumno.matricula === 'string' ? alumno.matricula : '',
  };
}

/**
 * Convierte una inscripción en un objeto JSON estable.
 *
 * @param {Object} inscripcion Documento plano con id.
 * @param {Object|null} alumno
 * @returns {Object}
 */
function serializarInscripcion(inscripcion, alumno) {
  return {
    id: inscripcion.id,
    courseId: inscripcion.courseId || null,
    studentId: inscripcion.studentId || null,
    student: serializarAlumno(alumno),
    grade: Number.isFinite(inscripcion.grade) ? inscripcion.grade : null,
    attendance: Number.isFinite(inscripcion.attendance)
      ? inscripcion.attendance
      : null,
    source: inscripcion.source === 'embedded' ? 'embedded' : 'enrollment',
    createdAt: aISO(inscripcion.createdAt),
    updatedAt: aISO(inscripcion.updatedAt),
  };
}

// ============================================================
// CONSULTAS
// ============================================================

/**
 * Lista los alumnos inscritos en un curso.
 * Combina la colección "enrollments" con los arreglos embebidos legacy.
 *
 * @param {{uid:string, role:string}} usuario Profesor autenticado.
 * @param {string} courseId
 * @returns {Promise<Array<Object>>}
 */
async function listarAlumnos(usuario, courseId) {
  const curso = await verificarProfesorDuenoCurso(usuario, courseId);
  const snap = await db
    .collection(COLECCIONES.INSCRIPCIONES)
    .where('courseId', '==', curso.id)
    .get();

  const inscripciones = new Map();

  snap.docs.forEach((doc) => {
    const inscripcion = { ...doc.data(), id: doc.id };
    if (!esVisible(inscripcion) || !inscripcion.studentId) return;
    inscripciones.set(inscripcion.studentId, inscripcion);
  });

  // Los arreglos embebidos se muestran como filas adicionales para que el
  // profesor pueda ver y desinscribir datos legacy.
  idsAlumnosEmbebidos(curso).forEach((studentId) => {
    if (inscripciones.has(studentId)) return;

    inscripciones.set(studentId, {
      id: null,
      courseId: curso.id,
      studentId,
      grade: null,
      attendance: null,
      source: 'embedded',
    });
  });

  const alumnos = await obtenerAlumnosPorIds([...inscripciones.keys()]);

  return [...inscripciones.values()]
    .map((inscripcion) =>
      serializarInscripcion(
        inscripcion,
        alumnos.get(inscripcion.studentId) || null
      )
    )
    .sort((a, b) => {
      const nombreA = a.student?.name || '';
      const nombreB = b.student?.name || '';
      return nombreA.localeCompare(nombreB, 'es', { sensitivity: 'base' });
    });
}

// ============================================================
// ESCRITURAS
// ============================================================

/**
 * Inscribe a un alumno en un curso.
 *
 * - Si ya hay una inscripción activa: 409 ALREADY_ENROLLED.
 * - Si hay una inscripción borrada lógicamente: se reactiva (se conservan
 *   la calificación y la asistencia).
 * - Si solo estaba en un arreglo embebido legacy: se crea la inscripción y
 *   se quita del arreglo para no duplicar la pertenencia.
 *
 * @param {{uid:string, role:string}} usuario Profesor autenticado.
 * @param {string} courseId
 * @param {Object} datos Body con studentId, email o matricula.
 * @returns {Promise<Object>} Inscripción serializada.
 */
async function inscribirAlumno(usuario, courseId, datos = {}) {
  const curso = await verificarProfesorDuenoCurso(usuario, courseId);
  const alumno = await resolverAlumno(datos);
  const ahora = new Date();

  const snap = await db
    .collection(COLECCIONES.INSCRIPCIONES)
    .where('studentId', '==', alumno.id)
    .get();

  const delCurso = snap.docs
    .map((doc) => ({ ...doc.data(), id: doc.id }))
    .filter((inscripcion) => inscripcion.courseId === curso.id);

  const activa = delCurso.find(esVisible);
  if (activa) {
    throw new ApiError(
      409,
      'El alumno ya está inscrito en este curso.',
      'ALREADY_ENROLLED'
    );
  }

  const batch = db.batch();
  const eliminada = delCurso.find((inscripcion) => !esVisible(inscripcion));
  let inscripcion;

  if (eliminada) {
    // Reactivación: se conservan grade y attendance históricos.
    const ref = db.collection(COLECCIONES.INSCRIPCIONES).doc(eliminada.id);
    const patch = {
      isDeleted: false,
      deletedAt: null,
      deletedBy: null,
      updatedAt: ahora,
      updatedBy: usuario.uid,
    };

    batch.update(ref, patch);
    inscripcion = { ...eliminada, ...patch, id: eliminada.id };
  } else {
    const ref = db
      .collection(COLECCIONES.INSCRIPCIONES)
      .doc(`${curso.id}_${alumno.id}`);
    const nueva = {
      courseId: curso.id,
      studentId: alumno.id,
      grade: null,
      attendance: 100,
      isDeleted: false,
      createdAt: ahora,
      updatedAt: ahora,
      enrolledBy: usuario.uid,
    };

    batch.set(ref, nueva);
    inscripcion = { ...nueva, id: ref.id };
  }

  // Normaliza los arreglos embebidos si el alumno también estaba allí.
  const patchCurso = patchSinAlumnoEmbebido(curso, alumno.id, ahora);
  if (Object.keys(patchCurso).length > 0) {
    batch.update(db.collection(COLECCIONES.CURSOS).doc(curso.id), patchCurso);
  }

  await batch.commit();

  return serializarInscripcion(inscripcion, alumno);
}

/**
 * Desinscribe a un alumno de un curso mediante borrado lógico.
 *
 * Se eliminan todas las inscripciones activas del par alumno/curso (puede
 * haber duplicados legacy) y se limpian los arreglos embebidos. Si no hay
 * ninguna inscripción activa ni referencia embebida: 404.
 *
 * @param {{uid:string, role:string}} usuario Profesor autenticado.
 * @param {string} courseId
 * @param {string} studentId
 * @returns {Promise<Object>}
 */
async function desinscribirAlumno(usuario, courseId, studentId) {
  const curso = await verificarProfesorDuenoCurso(usuario, courseId);
  const alumnoId = textoRequerido(studentId, 'studentId');
  const ahora = new Date();

  const snap = await db
    .collection(COLECCIONES.INSCRIPCIONES)
    .where('studentId', '==', alumnoId)
    .get();

  const activas = snap.docs
    .map((doc) => ({ ...doc.data(), id: doc.id }))
    .filter(
      (inscripcion) => inscripcion.courseId === curso.id && esVisible(inscripcion)
    );

  const estabaEmbebido = idsAlumnosEmbebidos(curso).includes(alumnoId);

  if (activas.length === 0 && !estabaEmbebido) {
    throw new ApiError(
      404,
      'El alumno no está inscrito en este curso.',
      'ENROLLMENT_NOT_FOUND'
    );
  }

  const batch = db.batch();

  activas.forEach((inscripcion) => {
    batch.update(
      db.collection(COLECCIONES.INSCRIPCIONES).doc(inscripcion.id),
      {
        isDeleted: true,
        deletedAt: ahora,
        deletedBy: usuario.uid,
        updatedAt: ahora,
        updatedBy: usuario.uid,
      }
    );
  });

  const patchCurso = patchSinAlumnoEmbebido(curso, alumnoId, ahora);
  if (Object.keys(patchCurso).length > 0) {
    batch.update(db.collection(COLECCIONES.CURSOS).doc(curso.id), patchCurso);
  }

  await batch.commit();

  return {
    courseId: curso.id,
    studentId: alumnoId,
    enrollmentIds: activas.map((inscripcion) => inscripcion.id),
    removedFromEmbedded: estabaEmbebido,
    deletedAt: aISO(ahora),
  };
}

module.exports = {
  listarAlumnos,
  inscribirAlumno,
  desinscribirAlumno,
};
