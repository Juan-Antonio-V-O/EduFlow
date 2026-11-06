// scripts/migrarDatosP2.js
/**
 * Migración asistida de datos para P2 (biblioteca + cursos/inscripciones).
 *
 * ¿Por qué existe este script?
 * Los datos de prueba originales usan IDs ficticios:
 *  - Cursos con profesorId "uid_profesor_001".
 *  - Inscripciones del usuario legacy "uid_prueba_001" (rol "Alumno").
 *  - Recursos de biblioteca subidos por "uid_profesor_001".
 *
 * P1/P2 validan contra usuarios y cursos reales, así que esos datos deben
 * migrarse para que los profesores y alumnos reales puedan usar la API.
 *
 * SEGURIDAD:
 *  - Por defecto SOLO hace un dry-run: muestra el plan y no escribe nada.
 *  - Para aplicar cambios hay que pasar --apply de forma explícita.
 *  - No elimina documentos: solo actualiza campos y hace borrado lógico de
 *    inscripciones inválidas (isDeleted: true).
 *  - Valida TODO el mapeo antes de la primera escritura. Si algo no existe,
 *    aborta sin tocar Firestore.
 *
 * Uso:
 *   node scripts/migrarDatosP2.js [rutaMapping] [--apply]
 *
 * Ejemplo:
 *   node scripts/migrarDatosP2.js scripts/migracion-p2.json
 *   node scripts/migrarDatosP2.js scripts/migracion-p2.json --apply
 *
 * Formato del mapping (ver scripts/migracion-p2.example.json):
 * {
 *   "courses": {
 *     "curso_matematicas_101": "profesor1@escuela.edu"
 *   },
 *   "enrollments": [
 *     { "courseId": "curso_matematicas_101", "email": "alumno1@escuela.edu" }
 *   ],
 *   "libraryCourseFixes": [
 *     { "resourceId": "idRecurso", "courseId": "idCursoCorrecto" }
 *   ],
 *   "syncLibraryUploaders": true,
 *   "removeLegacyEnrollments": true
 * }
 */

const fs = require('fs');
const path = require('path');
const { db } = require('../src/config/firebase');

// Si no se indica otra ruta, se usa este archivo (que NO está versionado
// necesariamente; el ejemplo sí lo está).
const MAPPING_POR_DEFECTO = path.join(__dirname, 'migracion-p2.json');

// Límite seguro por lote de Firestore (el máximo real es 500 operaciones).
const TAMANO_LOTE = 400;

// UID ficticio usado por los scripts antiguos.
const UID_PROFESOR_LEGACY = 'uid_profesor_001';

/**
 * Una entidad está visible si no fue borrada lógicamente.
 *
 * @param {Object} datos
 * @returns {boolean}
 */
function esVisible(datos) {
  return Boolean(datos) && datos.isDeleted !== true;
}

/**
 * Divide una lista en lotes.
 *
 * @param {Array} lista
 * @param {number} tamano
 * @returns {Array<Array>}
 */
function lotes(lista, tamano) {
  const resultado = [];
  for (let i = 0; i < lista.length; i += tamano) {
    resultado.push(lista.slice(i, i + tamano));
  }
  return resultado;
}

/**
 * Lee el archivo de mapping y valida su estructura básica.
 *
 * @param {string} ruta
 * @returns {Object}
 */
function leerMapping(ruta) {
  if (!fs.existsSync(ruta)) {
    throw new Error(
      `No existe el archivo de mapping: ${ruta}\n` +
        'Copia scripts/migracion-p2.example.json y ajústalo.'
    );
  }

  let mapping;
  try {
    mapping = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  } catch (error) {
    throw new Error(`El mapping no es JSON válido: ${error.message}`);
  }

  if (!mapping || typeof mapping !== 'object' || Array.isArray(mapping)) {
    throw new Error('El mapping debe ser un objeto JSON.');
  }

  if (mapping.courses !== undefined) {
    if (
      !mapping.courses ||
      typeof mapping.courses !== 'object' ||
      Array.isArray(mapping.courses)
    ) {
      throw new Error('"courses" debe ser un objeto { courseId: emailProfesor }.');
    }
  }

  if (mapping.enrollments !== undefined && !Array.isArray(mapping.enrollments)) {
    throw new Error('"enrollments" debe ser un arreglo.');
  }

  if (
    mapping.libraryCourseFixes !== undefined &&
    !Array.isArray(mapping.libraryCourseFixes)
  ) {
    throw new Error('"libraryCourseFixes" debe ser un arreglo.');
  }

  return {
    courses: mapping.courses || {},
    enrollments: mapping.enrollments || [],
    libraryCourseFixes: mapping.libraryCourseFixes || [],
    syncLibraryUploaders: mapping.syncLibraryUploaders === true,
    removeLegacyEnrollments: mapping.removeLegacyEnrollments === true,
    cursosSinAsignar: [],
  };
}

/**
 * Carga en memoria los documentos necesarios para calcular el plan.
 *
 * @returns {Promise<Object>}
 */
async function cargarDatos() {
  const [usersSnap, coursesSnap, enrollmentsSnap, resourcesSnap] = await Promise.all([
    db.collection('users').get(),
    db.collection('courses').get(),
    db.collection('enrollments').get(),
    db.collection('libraryResources').get(),
  ]);

  const users = usersSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const courses = coursesSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const enrollments = enrollmentsSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const resources = resourcesSnap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

  return {
    users,
    courses,
    enrollments,
    resources,
    userById: new Map(users.map((u) => [u.id, u])),
    userByEmail: new Map(
      users
        .filter((u) => typeof u.email === 'string')
        .map((u) => [u.email.toLowerCase(), u])
    ),
    courseById: new Map(courses.map((c) => [c.id, c])),
    resourceById: new Map(resources.map((r) => [r.id, r])),
  };
}

/**
 * Busca un usuario por correo y valida su rol.
 *
 * @param {Object} datos
 * @param {string} email
 * @param {string} rolEsperado
 * @param {string} contexto
 * @returns {Object}
 */
function exigirUsuario(datos, email, rolEsperado, contexto) {
  if (typeof email !== 'string' || !email.trim()) {
    throw new Error(`${contexto}: falta el correo.`);
  }

  const usuario = datos.userByEmail.get(email.trim().toLowerCase());

  if (!usuario) {
    throw new Error(`${contexto}: no existe el usuario "${email}".`);
  }

  if (!esVisible(usuario)) {
    throw new Error(`${contexto}: el usuario "${email}" está eliminado lógicamente.`);
  }

  if (usuario.role !== rolEsperado) {
    throw new Error(
      `${contexto}: "${email}" tiene rol "${usuario.role}", se esperaba "${rolEsperado}".`
    );
  }

  return usuario;
}

/**
 * Busca un curso visible.
 *
 * @param {Object} datos
 * @param {string} courseId
 * @param {string} contexto
 * @returns {Object}
 */
function exigirCurso(datos, courseId, contexto) {
  if (typeof courseId !== 'string' || !courseId.trim()) {
    throw new Error(`${contexto}: falta el courseId.`);
  }

  const curso = datos.courseById.get(courseId);

  if (!curso) {
    throw new Error(`${contexto}: no existe el curso "${courseId}".`);
  }

  if (!esVisible(curso)) {
    throw new Error(`${contexto}: el curso "${courseId}" está eliminado lógicamente.`);
  }

  return curso;
}

/**
 * Indica si un UID es un propietario legacy/desconocido que se puede reemplazar.
 *
 * @param {Object} datos
 * @param {string|null|undefined} uid
 * @returns {boolean}
 */
function esPropietarioLegacy(datos, uid) {
  if (!uid || uid === UID_PROFESOR_LEGACY) return true;

  const usuario = datos.userById.get(uid);
  if (!usuario || !esVisible(usuario)) return true;

  // Un alumno no debería figurar como uploadedBy de un recurso.
  return usuario.role !== 'teacher';
}

/**
 * Construye el plan completo sin escribir en Firestore.
 *
 * @param {Object} datos
 * @param {Object} mapping
 * @returns {Object}
 */
function construirPlan(datos, mapping) {
  const plan = {
    courseUpdates: [],
    enrollmentCreates: [],
    enrollmentExists: [],
    libraryCourseUpdates: [],
    libraryUploaderUpdates: [],
    legacyEnrollmentRemovals: [],
    cursosSinAsignar: [],
  };

  // 1. Cursos -> profesor.
  const profesorPorCurso = new Map();

  for (const [courseId, email] of Object.entries(mapping.courses)) {
    const curso = exigirCurso(datos, courseId, 'courses');
    const profesor = exigirUsuario(datos, email, 'teacher', `courses["${courseId}"]`);

    profesorPorCurso.set(courseId, profesor);

    const propietarioActual = curso.profesorId || curso.teacherId || null;

    if (propietarioActual !== profesor.id) {
      plan.courseUpdates.push({
        courseId,
        courseName: curso.nombre || curso.name || courseId,
        anterior: propietarioActual,
        nuevo: profesor.id,
        profesorEmail: profesor.email,
        profesorNombre: profesor.name || profesor.email,
      });
    }
  }

  // Cursos visibles que siguen con propietario legacy y no están en el mapping.
  for (const curso of datos.courses) {
    if (!esVisible(curso)) continue;
    if (profesorPorCurso.has(curso.id)) continue;

    const propietario = curso.profesorId || curso.teacherId || null;
    if (esPropietarioLegacy(datos, propietario)) {
      plan.cursosSinAsignar.push({
        courseId: curso.id,
        courseName: curso.nombre || curso.name || curso.id,
        propietarioActual: propietario,
      });
    }
  }

  // 2. Inscripciones propuestas.
  for (const [indice, item] of mapping.enrollments.entries()) {
    const contexto = `enrollments[${indice}]`;
    const curso = exigirCurso(datos, item.courseId, contexto);
    const alumno = exigirUsuario(datos, item.email, 'student', contexto);

    const yaExiste = datos.enrollments.some(
      (inscripcion) =>
        esVisible(inscripcion) &&
        inscripcion.courseId === curso.id &&
        inscripcion.studentId === alumno.id
    );

    if (yaExiste) {
      plan.enrollmentExists.push({
        courseId: curso.id,
        courseName: curso.nombre || curso.name || curso.id,
        alumnoEmail: alumno.email,
        alumnoNombre: alumno.name || alumno.email,
      });
      continue;
    }

    plan.enrollmentCreates.push({
      courseId: curso.id,
      courseName: curso.nombre || curso.name || curso.id,
      studentId: alumno.id,
      alumnoEmail: alumno.email,
      alumnoNombre: alumno.name || alumno.email,
    });
  }

  // 3. Correcciones de courseId en recursos de biblioteca.
  for (const [indice, item] of mapping.libraryCourseFixes.entries()) {
    const contexto = `libraryCourseFixes[${indice}]`;

    if (typeof item.resourceId !== 'string' || !item.resourceId.trim()) {
      throw new Error(`${contexto}: falta el resourceId.`);
    }

    const recurso = datos.resourceById.get(item.resourceId);

    if (!recurso) {
      throw new Error(`${contexto}: no existe el recurso "${item.resourceId}".`);
    }

    if (!esVisible(recurso)) {
      throw new Error(`${contexto}: el recurso está eliminado lógicamente.`);
    }

    const curso = exigirCurso(datos, item.courseId, contexto);
    const courseIdActual = recurso.courseId || null;

    if (courseIdActual !== curso.id) {
      plan.libraryCourseUpdates.push({
        resourceId: recurso.id,
        title: recurso.title || '(sin título)',
        courseIdAnterior: courseIdActual,
        courseIdNuevo: curso.id,
        courseName: curso.nombre || curso.name || curso.id,
      });
    }
  }

  // 4. Sincronizar uploadedBy de recursos cuyo uploader es legacy/desconocido.
  if (mapping.syncLibraryUploaders) {
    // Se incluyen los cursos mapeados y los recursos corregidos en el paso 3.
    const cursosObjetivo = new Map(
      [...profesorPorCurso.entries()].map(([courseId, profesor]) => [courseId, profesor])
    );

    for (const fix of plan.libraryCourseUpdates) {
      const profesor = profesorPorCurso.get(fix.courseIdNuevo);
      if (profesor) cursosObjetivo.set(fix.courseIdNuevo, profesor);
    }

    for (const recurso of datos.resources) {
      if (!esVisible(recurso)) continue;

      // El courseId efectivo puede ser el corregido en este mismo plan.
      const fix = plan.libraryCourseUpdates.find((f) => f.resourceId === recurso.id);
      const courseIdEfectivo = fix ? fix.courseIdNuevo : recurso.courseId;

      const profesor = cursosObjetivo.get(courseIdEfectivo);
      if (!profesor) continue;

      const uploaderActual = recurso.uploadedBy || recurso.teacherId || null;
      if (!esPropietarioLegacy(datos, uploaderActual)) continue;

      plan.libraryUploaderUpdates.push({
        resourceId: recurso.id,
        title: recurso.title || '(sin título)',
        courseId: courseIdEfectivo,
        courseName: profesorPorCurso.get(courseIdEfectivo)
          ? datos.courseById.get(courseIdEfectivo)?.nombre ||
            datos.courseById.get(courseIdEfectivo)?.name ||
            courseIdEfectivo
          : courseIdEfectivo,
        uploaderAnterior: uploaderActual,
        uploaderNuevo: profesor.id,
        profesorEmail: profesor.email,
        profesorNombre: profesor.name || profesor.email,
      });
    }
  }

  // 5. Inscripciones legacy: usuario inexistente, borrado o con rol inválido.
  if (mapping.removeLegacyEnrollments) {
    for (const inscripcion of datos.enrollments) {
      if (!esVisible(inscripcion)) continue;

      const alumno = datos.userById.get(inscripcion.studentId);
      const rolValido = alumno && esVisible(alumno) && alumno.role === 'student';

      if (!rolValido) {
        plan.legacyEnrollmentRemovals.push({
          enrollmentId: inscripcion.id,
          courseId: inscripcion.courseId || null,
          studentId: inscripcion.studentId || null,
          alumnoEmail: alumno ? alumno.email || null : null,
          rolActual: alumno ? alumno.role || null : null,
          motivo: !alumno
            ? 'usuario inexistente'
            : !esVisible(alumno)
              ? 'usuario eliminado'
              : `rol inválido (${alumno.role || 'sin rol'})`,
        });
      }
    }
  }

  return plan;
}

/**
 * Imprime el plan de forma legible.
 *
 * @param {Object} plan
 * @param {string} mappingPath
 * @param {boolean} aplicar
 */
function imprimirPlan(plan, mappingPath, aplicar) {
  console.log('============================================================');
  console.log(aplicar ? ' MODO: APLICAR CAMBIOS' : ' MODO: DRY-RUN (no se escribe nada)');
  console.log(` Mapping: ${mappingPath}`);
  console.log('============================================================\n');

  console.log(`Cursos a reasignar: ${plan.courseUpdates.length}`);
  plan.courseUpdates.forEach((c) => {
    console.log(
      `  - ${c.courseName} (${c.courseId}): ${c.anterior || '(sin asignar)'} -> ` +
        `${c.profesorNombre} <${c.profesorEmail}> (${c.nuevo})`
    );
  });

  console.log(`\nCursos visibles que aún no tienen profesor real: ${plan.cursosSinAsignar.length}`);
  plan.cursosSinAsignar.forEach((c) => {
    console.log(`  - ${c.courseName} (${c.courseId}) propietario: ${c.propietarioActual || '(sin asignar)'}`);
  });

  console.log(`\nInscripciones a crear: ${plan.enrollmentCreates.length}`);
  plan.enrollmentCreates.forEach((e) => {
    console.log(`  - ${e.alumnoNombre} <${e.alumnoEmail}> -> ${e.courseName} (${e.courseId})`);
  });

  console.log(`\nInscripciones que ya existen (se omiten): ${plan.enrollmentExists.length}`);
  plan.enrollmentExists.forEach((e) => {
    console.log(`  - ${e.alumnoNombre} <${e.alumnoEmail}> en ${e.courseName}`);
  });

  console.log(`\nRecursos con courseId a corregir: ${plan.libraryCourseUpdates.length}`);
  plan.libraryCourseUpdates.forEach((r) => {
    console.log(
      `  - ${r.title} (${r.resourceId}): ${r.courseIdAnterior || '(sin curso)'} -> ` +
        `${r.courseName} (${r.courseIdNuevo})`
    );
  });

  console.log(`\nRecursos con uploadedBy a sincronizar: ${plan.libraryUploaderUpdates.length}`);
  plan.libraryUploaderUpdates.forEach((r) => {
    console.log(
      `  - ${r.title} (${r.resourceId}): ${r.uploaderAnterior || '(sin uploader)'} -> ` +
        `${r.profesorNombre} <${r.profesorEmail}>`
    );
  });

  console.log(`\nInscripciones legacy a borrar lógicamente: ${plan.legacyEnrollmentRemovals.length}`);
  plan.legacyEnrollmentRemovals.forEach((e) => {
    console.log(
      `  - ${e.enrollmentId} (alumno ${e.studentId || '?'}): ${e.motivo}`
    );
  });

  const total =
    plan.courseUpdates.length +
    plan.enrollmentCreates.length +
    plan.libraryCourseUpdates.length +
    plan.libraryUploaderUpdates.length +
    plan.legacyEnrollmentRemovals.length;

  console.log(`\nTOTAL DE OPERACIONES DE ESCRITURA: ${total}`);

  if (!aplicar && total > 0) {
    console.log(
      '\nPara aplicar estos cambios, revisa el mapping y ejecuta de nuevo con --apply.'
    );
  }

  if (total === 0) {
    console.log('\nNo hay cambios pendientes con el mapping actual.');
  }
}

/**
 * Aplica el plan en lotes. Solo se llama si el usuario pasó --apply.
 *
 * @param {Object} plan
 * @param {Object} mapping
 * @param {Object} datos
 * @returns {Promise<void>}
 */
async function aplicarPlan(plan, mapping, datos) {
  const ahora = new Date();
  const operaciones = [];

  // Cada operación es { tipo, ref, datos } para poder ejecutarla por lotes.
  for (const cambio of plan.courseUpdates) {
    operaciones.push({
      tipo: 'curso',
      ref: db.collection('courses').doc(cambio.courseId),
      datos: {
        profesorId: cambio.nuevo,
        updatedAt: ahora,
      },
    });
  }

  for (const inscripcion of plan.enrollmentCreates) {
    operaciones.push({
      tipo: 'inscripcion',
      ref: db.collection('enrollments').doc(),
      datos: {
        courseId: inscripcion.courseId,
        studentId: inscripcion.studentId,
        grade: null,
        attendance: 100,
        isDeleted: false,
        createdAt: ahora,
        updatedAt: ahora,
      },
    });
  }

  for (const fix of plan.libraryCourseUpdates) {
    operaciones.push({
      tipo: 'recurso-curso',
      ref: db.collection('libraryResources').doc(fix.resourceId),
      datos: {
        courseId: fix.courseIdNuevo,
        updatedAt: ahora,
      },
    });
  }

  for (const cambio of plan.libraryUploaderUpdates) {
    operaciones.push({
      tipo: 'recurso-uploader',
      ref: db.collection('libraryResources').doc(cambio.resourceId),
      datos: {
        uploadedBy: cambio.uploaderNuevo,
        updatedAt: ahora,
      },
    });
  }

  for (const eliminacion of plan.legacyEnrollmentRemovals) {
    operaciones.push({
      tipo: 'inscripcion-legacy',
      ref: db.collection('enrollments').doc(eliminacion.enrollmentId),
      datos: {
        isDeleted: true,
        deletedAt: ahora,
        deletedBy: 'migrarDatosP2',
        updatedAt: ahora,
      },
    });
  }

  let aplicadas = 0;

  for (const grupo of lotes(operaciones, TAMANO_LOTE)) {
    const batch = db.batch();

    for (const operacion of grupo) {
      if (operacion.tipo === 'inscripcion') {
        batch.set(operacion.ref, operacion.datos);
      } else {
        batch.update(operacion.ref, operacion.datos);
      }
    }

    await batch.commit();
    aplicadas += grupo.length;
    console.log(`Lote aplicado: ${aplicadas}/${operaciones.length}`);
  }

  console.log('\n✅ Migración aplicada correctamente.');
}

async function main() {
  const args = process.argv.slice(2);
  const aplicar = args.includes('--apply');
  const rutaMapping =
    args.find((arg) => !arg.startsWith('--')) || MAPPING_POR_DEFECTO;

  const mapping = leerMapping(path.resolve(rutaMapping));
  const datos = await cargarDatos();
  const plan = construirPlan(datos, mapping);

  imprimirPlan(plan, path.resolve(rutaMapping), aplicar);

  if (aplicar) {
    await aplicarPlan(plan, mapping, datos);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  });
