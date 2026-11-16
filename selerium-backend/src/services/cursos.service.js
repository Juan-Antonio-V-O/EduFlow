// src/services/cursos.service.js
/**
 * Lógica de negocio del módulo de cursos.
 *
 * Responsabilidades:
 *  - Listar los cursos que imparte un profesor o en los que está inscrito un alumno.
 *  - Consultar el detalle con control de acceso.
 *  - Crear, actualizar y borrar lógicamente cursos.
 *  - Validar que solo el profesor propietario pueda administrar un curso.
 *
 * Los controladores no hablan directamente con Firestore: llaman a estas
 * funciones y convierten los ApiError en respuestas JSON uniformes.
 *
 * Modelo de Firestore (colección "courses"):
 *  - nombre: string
 *  - descripcion: string
 *  - coverUrl: string|null
 *  - profesorId: string (UID del profesor propietario)
 *  - teacherId: string (compatibilidad con datos antiguos)
 *  - isDeleted: boolean
 *  - createdAt / updatedAt: Timestamp
 *
 * La API expone nombres en inglés (name, description, teacherId) para ser
 * consistente con el resto de endpoints, y traduce al modelo en español.
 */

const { db } = require('../config/firebase');
const { ApiError } = require('../utils/api-error');
const { aISO, aMillis } = require('../utils/serializar');

// Se reutiliza el helper de P1 para no duplicar la lógica de inscripciones.
// Ese helper combina la colección "enrollments" con los arreglos embebidos
// que usaban los datos antiguos del proyecto. tareas.service no importa este
// archivo, así que no se genera una dependencia circular.
const { obtenerCourseIdsDelAlumno } = require('./tareas.service');

// Nombres de colecciones en un solo lugar para evitar errores de escritura.
const COLECCIONES = Object.freeze({
  CURSOS: 'courses',
  TAREAS: 'assignments',
  RECURSOS: 'libraryResources',
  INSCRIPCIONES: 'enrollments',
  USUARIOS: 'users',
});

// Límites de validación de los campos editables de un curso.
const MAX_NOMBRE = 150;
const MAX_DESCRIPCION = 2000;
const MAX_URL = 2048;

// Firestore permite recuperar hasta 500 documentos con getAll; se usa un
// margen menor para mantener los lotes pequeños y fáciles de depurar.
const LIMITE_GET_ALL = 300;

// ============================================================
// HELPERS GENERALES
// ============================================================

/**
 * Falla rápido si el servidor corre en MOCK_MODE (sin Firestore).
 * Las rutas de cursos necesitan persistencia real; es mejor devolver 503
 * que simular un curso que luego no existe.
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
 * Los documentos antiguos pueden no tener el campo isDeleted; se consideran
 * visibles.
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
 * Valida y normaliza un texto obligatorio.
 *
 * @param {*} valor
 * @param {string} campo
 * @param {number} maxLongitud
 * @returns {string}
 */
function textoRequerido(valor, campo, maxLongitud) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw new ApiError(
      400,
      `El campo "${campo}" es obligatorio.`,
      'VALIDATION_ERROR'
    );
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
 * Valida y normaliza un texto opcional. Devuelve '' si no se envía.
 *
 * @param {*} valor
 * @param {string} campo
 * @param {number} maxLongitud
 * @returns {string}
 */
function textoOpcional(valor, campo, maxLongitud) {
  if (valor === undefined || valor === null) return '';

  if (typeof valor !== 'string') {
    throw new ApiError(
      400,
      `El campo "${campo}" debe ser texto.`,
      'VALIDATION_ERROR'
    );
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
 * Devuelve null si no se envía; lanza 400 si el formato no es válido.
 *
 * @param {*} valor
 * @param {string} campo
 * @returns {string|null}
 */
function urlOpcional(valor, campo) {
  if (valor === undefined || valor === null || valor === '') return null;

  if (typeof valor !== 'string' || valor.length > MAX_URL) {
    throw new ApiError(
      400,
      `El campo "${campo}" no es una URL válida.`,
      'VALIDATION_ERROR'
    );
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

  // El id se coloca al final para que no pueda ser sobrescrito por un campo
  // del documento.
  return { ...snap.data(), id: snap.id };
}

/**
 * Devuelve el curso interno (con fechas originales de Firestore) o null.
 * No filtra isDeleted: cada función decide si un documento borrado es válido.
 *
 * @param {string} courseId
 * @returns {Promise<Object|null>}
 */
async function obtenerCursoInterno(courseId) {
  return obtenerDocumento(COLECCIONES.CURSOS, courseId);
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

// ============================================================
// PROPIETARIOS Y SERIALIZACIÓN
// ============================================================

/**
 * Devuelve los UIDs de los profesores propietarios de un curso.
 * Se aceptan tanto strings como arreglos porque los datos antiguos pueden
 * tener profesorId o teacherId con formatos distintos.
 *
 * @param {Object} curso
 * @returns {string[]}
 */
function idsProfesor(curso) {
  const ids = [];

  [curso.profesorId, curso.teacherId].forEach((valor) => {
    if (Array.isArray(valor)) {
      valor.forEach((item) => {
        if (typeof item === 'string' && item) ids.push(item);
      });
    } else if (typeof valor === 'string' && valor) {
      ids.push(valor);
    }
  });

  return [...new Set(ids)];
}

/**
 * Indica si un profesor es propietario del curso.
 *
 * @param {Object} curso
 * @param {string} uid
 * @returns {boolean}
 */
function esProfesorDueno(curso, uid) {
  return idsProfesor(curso).includes(uid);
}

/**
 * Convierte un curso de Firestore en un objeto JSON estable para el frontend.
 *
 * @param {Object} curso Documento plano con id.
 * @returns {Object}
 */
function serializarCurso(curso) {
  const teacherIds = idsProfesor(curso);

  return {
    id: curso.id,
    name: typeof curso.nombre === 'string' ? curso.nombre : '',
    description:
      typeof curso.descripcion === 'string' ? curso.descripcion : '',
    coverUrl: typeof curso.coverUrl === 'string' ? curso.coverUrl : null,
    teacherId: teacherIds[0] || null,
    teacherIds,
    createdAt: aISO(curso.createdAt),
    updatedAt: aISO(curso.updatedAt),
    isDeleted: curso.isDeleted === true,
  };
}

/**
 * Añade el nombre del profesor a una lista de cursos.
 * Se consulta una sola vez por profesor aunque aparezca en varios cursos.
 *
 * @param {Array<Object>} cursos
 * @returns {Promise<Array<Object>>}
 */
async function enriquecerCursos(cursos) {
  const teacherIds = [
    ...new Set(cursos.map((curso) => idsProfesor(curso)[0]).filter(Boolean)),
  ];

  const profesores = await Promise.all(
    teacherIds.map((teacherId) => obtenerUsuario(teacherId))
  );

  const profesorPorId = new Map(
    teacherIds.map((teacherId, indice) => [teacherId, profesores[indice]])
  );

  return cursos.map((curso) => {
    const teacherId = idsProfesor(curso)[0] || null;
    const profesor = teacherId ? profesorPorId.get(teacherId) : null;

    return {
      ...serializarCurso(curso),
      teacherName: profesor ? profesor.name || null : null,
    };
  });
}

/**
 * Ordena los cursos por fecha de creación descendente.
 * Los documentos sin fecha válida quedan al final.
 *
 * @param {Array<Object>} cursos
 * @returns {Array<Object>}
 */
function ordenarCursos(cursos) {
  return cursos.sort(
    (a, b) => (aMillis(b.createdAt) || 0) - (aMillis(a.createdAt) || 0)
  );
}

// ============================================================
// CONSULTAS DE CURSOS
// ============================================================

/**
 * Recupera varios cursos por ID usando lotes.
 * Se usa para la vista del alumno, que primero obtiene los IDs de sus
 * inscripciones y después necesita los documentos completos.
 *
 * @param {string[]} courseIds
 * @returns {Promise<Array<Object>>}
 */
async function obtenerCursosPorIds(courseIds) {
  asegurarFirestore();

  const idsUnicos = [...new Set(courseIds.filter(Boolean))];
  if (idsUnicos.length === 0) return [];

  const grupos = fragmentos(idsUnicos, LIMITE_GET_ALL);

  const snapshots = await Promise.all(
    grupos.map((grupo) =>
      db.getAll(
        ...grupo.map((courseId) =>
          db.collection(COLECCIONES.CURSOS).doc(courseId)
        )
      )
    )
  );

  const cursos = [];
  snapshots.forEach((lista) => {
    lista.forEach((snap) => {
      if (snap.exists) cursos.push({ ...snap.data(), id: snap.id });
    });
  });

  return cursos;
}

/**
 * Lista los cursos que imparte un profesor.
 * Se consultan profesorId y teacherId, tanto en formato string como arreglo,
 * para no perder cursos creados por scripts antiguos.
 *
 * @param {string} uid
 * @returns {Promise<Array<Object>>}
 */
async function listarCursosProfesor(uid) {
  asegurarFirestore();

  const coleccion = db.collection(COLECCIONES.CURSOS);

  const consultas = [
    coleccion.where('profesorId', '==', uid).get(),
    // Si el campo no es un arreglo, Firestore devuelve una consulta sin
    // resultados; el catch evita que un dato antiguo inválido rompa el listado.
    coleccion.where('profesorId', 'array-contains', uid).get().catch(() => null),
    coleccion.where('teacherId', '==', uid).get(),
    coleccion.where('teacherId', 'array-contains', uid).get().catch(() => null),
  ];

  const snapshots = await Promise.all(consultas);
  const cursos = new Map();

  snapshots.forEach((snap) => {
    if (!snap) return;

    snap.docs.forEach((doc) => {
      const curso = { ...doc.data(), id: doc.id };
      if (esVisible(curso)) cursos.set(curso.id, curso);
    });
  });

  return ordenarCursos([...cursos.values()]);
}

/**
 * Lista los cursos en los que está inscrito un alumno.
 *
 * @param {string} uid
 * @returns {Promise<Array<Object>>}
 */
async function listarCursosAlumno(uid) {
  const courseIds = await obtenerCourseIdsDelAlumno(uid);
  const cursos = await obtenerCursosPorIds(courseIds);

  return ordenarCursos(cursos.filter(esVisible));
}

/**
 * Lista cursos según el rol del usuario autenticado.
 *
 * @param {{uid:string, role:string}} usuario
 * @returns {Promise<Array<Object>>}
 */
async function listarCursos(usuario) {
  if (!usuario || !usuario.uid) {
    throw new ApiError(
      401,
      'Token no proporcionado. Inicia sesión nuevamente.',
      'UNAUTHORIZED'
    );
  }

  if (usuario.role === 'teacher') {
    const cursos = await listarCursosProfesor(usuario.uid);
    return enriquecerCursos(cursos);
  }

  if (usuario.role === 'student') {
    const cursos = await listarCursosAlumno(usuario.uid);
    return enriquecerCursos(cursos);
  }

  throw new ApiError(
    403,
    'Rol no autorizado para consultar cursos.',
    'FORBIDDEN'
  );
}

/**
 * Verifica que el profesor sea propietario de un curso visible.
 * A diferencia de la validación de tareas, aquí NO se permite administrar
 * cursos sin profesor asignado: solo el dueño real puede editarlos o borrarlos.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {string} courseId
 * @returns {Promise<Object>} Curso interno validado.
 */
async function verificarProfesorDuenoCurso(usuario, courseId) {
  if (!usuario || usuario.role !== 'teacher') {
    throw new ApiError(
      403,
      'Solo un profesor puede administrar cursos.',
      'FORBIDDEN'
    );
  }

  const curso = await obtenerCursoInterno(courseId);

  if (!curso || !esVisible(curso)) {
    throw new ApiError(404, 'Curso no encontrado.', 'COURSE_NOT_FOUND');
  }

  if (!esProfesorDueno(curso, usuario.uid)) {
    throw new ApiError(
      403,
      'No tienes permiso para administrar este curso.',
      'NOT_COURSE_OWNER'
    );
  }

  return curso;
}

/**
 * Obtiene el detalle de un curso si el usuario tiene acceso.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {string} courseId
 * @returns {Promise<Object>} Curso enriquecido.
 */
async function obtenerCurso(usuario, courseId) {
  if (!usuario || !usuario.uid) {
    throw new ApiError(
      401,
      'Token no proporcionado. Inicia sesión nuevamente.',
      'UNAUTHORIZED'
    );
  }

  if (typeof courseId !== 'string' || !courseId.trim()) {
    throw new ApiError(404, 'Curso no encontrado.', 'COURSE_NOT_FOUND');
  }

  const curso = await obtenerCursoInterno(courseId.trim());

  if (!curso || !esVisible(curso)) {
    throw new ApiError(404, 'Curso no encontrado.', 'COURSE_NOT_FOUND');
  }

  if (usuario.role === 'teacher') {
    if (!esProfesorDueno(curso, usuario.uid)) {
      throw new ApiError(
        403,
        'No tienes permiso para ver este curso.',
        'NOT_COURSE_OWNER'
      );
    }
  } else if (usuario.role === 'student') {
    const courseIds = await obtenerCourseIdsDelAlumno(usuario.uid);
    if (!courseIds.includes(curso.id)) {
      throw new ApiError(
        403,
        'No estás inscrito en este curso.',
        'NOT_ENROLLED'
      );
    }
  } else {
    throw new ApiError(403, 'Rol no autorizado.', 'FORBIDDEN');
  }

  const [enriquecido] = await enriquecerCursos([curso]);
  return enriquecido;
}

// ============================================================
// CRUD DE CURSOS
// ============================================================

/**
 * Crea un curso para el profesor autenticado.
 * El propietario se toma SIEMPRE del token, nunca del body.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {Object} datos Body de la petición.
 * @returns {Promise<Object>} Curso creado.
 */
async function crearCurso(usuario, datos = {}) {
  if (!usuario || usuario.role !== 'teacher') {
    throw new ApiError(
      403,
      'Solo un profesor puede crear cursos.',
      'FORBIDDEN'
    );
  }

  asegurarFirestore();

  const name = textoRequerido(datos.name, 'name', MAX_NOMBRE);
  const description = textoOpcional(
    datos.description,
    'description',
    MAX_DESCRIPCION
  );
  const coverUrl = urlOpcional(datos.coverUrl, 'coverUrl');
  const ahora = new Date();

  const nuevoCurso = {
    nombre: name,
    descripcion: description,
    coverUrl,
    profesorId: usuario.uid,
    isDeleted: false,
    createdAt: ahora,
    updatedAt: ahora,
  };

  const ref = db.collection(COLECCIONES.CURSOS).doc();
  await ref.set(nuevoCurso);

  const [enriquecido] = await enriquecerCursos([
    { ...nuevoCurso, id: ref.id },
  ]);

  return enriquecido;
}

/**
 * Actualiza los campos editables de un curso.
 * El propietario (profesorId/teacherId) y el ID son inmutables.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {string} courseId
 * @param {Object} cambios
 * @returns {Promise<Object>} Curso actualizado.
 */
async function actualizarCurso(usuario, courseId, cambios = {}) {
  const curso = await verificarProfesorDuenoCurso(usuario, courseId);

  // El dueño no se puede transferir desde este endpoint. Si en el futuro se
  // necesita, debe ser una operación explícita y auditada.
  if (
    cambios.profesorId !== undefined ||
    cambios.teacherId !== undefined ||
    cambios.courseId !== undefined ||
    cambios.id !== undefined
  ) {
    throw new ApiError(
      400,
      'No se puede cambiar el propietario ni el ID de un curso.',
      'COURSE_OWNER_IMMUTABLE'
    );
  }

  const patch = {};

  if (cambios.name !== undefined) {
    patch.nombre = textoRequerido(cambios.name, 'name', MAX_NOMBRE);
  }

  if (cambios.description !== undefined) {
    patch.descripcion = textoOpcional(
      cambios.description,
      'description',
      MAX_DESCRIPCION
    );
  }

  if (cambios.coverUrl !== undefined) {
    patch.coverUrl = urlOpcional(cambios.coverUrl, 'coverUrl');
  }

  if (Object.keys(patch).length === 0) {
    throw new ApiError(
      400,
      'No se enviaron campos válidos para actualizar.',
      'VALIDATION_ERROR'
    );
  }

  patch.updatedAt = new Date();

  await db.collection(COLECCIONES.CURSOS).doc(curso.id).update(patch);

  const [enriquecido] = await enriquecerCursos([{ ...curso, ...patch }]);
  return enriquecido;
}

/**
 * Cuenta el contenido activo asociado a un curso.
 * Se revisan tareas, recursos de biblioteca, inscripciones y los arreglos
 * embebidos que usaban los datos antiguos.
 *
 * @param {Object} curso
 * @returns {Promise<{tareas:number, recursos:number, alumnos:number, total:number}>}
 */
async function contarContenidoActivo(curso) {
  const [tareasSnap, recursosSnap, inscripcionesSnap] = await Promise.all([
    db.collection(COLECCIONES.TAREAS).where('courseId', '==', curso.id).get(),
    db.collection(COLECCIONES.RECURSOS).where('courseId', '==', curso.id).get(),
    db
      .collection(COLECCIONES.INSCRIPCIONES)
      .where('courseId', '==', curso.id)
      .get(),
  ]);

  const tareas = tareasSnap.docs.filter((doc) => esVisible(doc.data())).length;
  const recursos = recursosSnap.docs.filter((doc) =>
    esVisible(doc.data())
  ).length;
  const inscripciones = inscripcionesSnap.docs.filter((doc) =>
    esVisible(doc.data())
  ).length;

  // Algunos cursos antiguos guardaban los alumnos dentro del propio documento.
  const alumnosEmbebidos = ['enrolledStudents', 'students', 'alumnos'].reduce(
    (total, campo) => {
      const lista = curso[campo];
      return total + (Array.isArray(lista) ? lista.length : 0);
    },
    0
  );

  const alumnos = inscripciones + alumnosEmbebidos;

  return {
    tareas,
    recursos,
    alumnos,
    total: tareas + recursos + alumnos,
  };
}

/**
 * Borrado lógico de un curso.
 *
 * Seguridad: solo se permite si el curso no tiene tareas, recursos ni alumnos
 * activos. Así se evita que P1/P2 sigan mostrando contenido de un curso que
 * ya no aparece en los listados. El contenido debe eliminarse primero.
 *
 * @param {{uid:string, role:string}} usuario
 * @param {string} courseId
 * @returns {Promise<{id:string, deletedAt:string|null}>}
 */
async function eliminarCurso(usuario, courseId) {
  const curso = await verificarProfesorDuenoCurso(usuario, courseId);
  const contenido = await contarContenidoActivo(curso);

  if (contenido.total > 0) {
    const detalles = [];

    if (contenido.tareas > 0) {
      detalles.push(
        `${contenido.tareas} tarea${contenido.tareas === 1 ? '' : 's'}`
      );
    }
    if (contenido.recursos > 0) {
      detalles.push(
        `${contenido.recursos} recurso${contenido.recursos === 1 ? '' : 's'} de biblioteca`
      );
    }
    if (contenido.alumnos > 0) {
      detalles.push(
        `${contenido.alumnos} alumno${contenido.alumnos === 1 ? '' : 's'} inscrito${contenido.alumnos === 1 ? '' : 's'}`
      );
    }

    throw new ApiError(
      409,
      `No se puede eliminar el curso porque todavía tiene ${detalles.join(', ')}. ` +
        'Elimina o archiva ese contenido primero.',
      'COURSE_NOT_EMPTY'
    );
  }

  const ahora = new Date();

  await db.collection(COLECCIONES.CURSOS).doc(curso.id).update({
    isDeleted: true,
    deletedAt: ahora,
    deletedBy: usuario.uid,
    updatedAt: ahora,
  });

  return { id: curso.id, deletedAt: aISO(ahora) };
}

module.exports = {
  listarCursos,
  obtenerCurso,
  crearCurso,
  actualizarCurso,
  eliminarCurso,
  // Se exporta para que el módulo de inscripciones reutilice exactamente la
  // misma comprobación de propiedad del curso.
  verificarProfesorDuenoCurso,
};
