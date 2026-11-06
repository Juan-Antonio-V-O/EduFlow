// scripts/inscribirAlumnoCurso.js
/**
 * Inscribe a un alumno real en un curso existente.
 *
 * ¿Por qué existe este script?
 * P1 filtra las tareas del alumno por los cursos en los que está inscrito.
 * Los scripts de prueba solo crearon inscripciones para "uid_prueba_001",
 * que no es una cuenta autenticable. Este script permite inscribir a los
 * alumnos reales (por correo) sin necesidad de un endpoint de inscripciones.
 *
 * Uso:
 *   node scripts/inscribirAlumnoCurso.js <courseId> <emailAlumno>
 *
 * Ejemplo:
 *   node scripts/inscribirAlumnoCurso.js curso_matematicas_101 alumno2@escuela.edu
 *
 * El script NO se ejecuta automáticamente y evita duplicar inscripciones.
 */

const { db } = require('../src/config/firebase');

/**
 * Busca un alumno por correo y valida que tenga rol student.
 *
 * @param {string} email
 * @returns {Promise<Object>} Documento del alumno con id.
 */
async function buscarAlumnoPorEmail(email) {
  const snap = await db
    .collection('users')
    .where('email', '==', email)
    .limit(1)
    .get();

  if (snap.empty) {
    throw new Error(`No existe ningún usuario con el correo "${email}".`);
  }

  const doc = snap.docs[0];
  const usuario = { ...doc.data(), id: doc.id };

  if (usuario.role !== 'student') {
    throw new Error(
      `El usuario "${email}" tiene rol "${usuario.role}", no "student".`
    );
  }

  return usuario;
}

/**
 * Comprueba si ya existe una inscripción activa para el alumno y el curso.
 * Se filtra courseId en memoria para no requerir un índice compuesto.
 *
 * @param {string} studentId
 * @param {string} courseId
 * @returns {Promise<boolean>}
 */
async function yaEstaInscrito(studentId, courseId) {
  const snap = await db
    .collection('enrollments')
    .where('studentId', '==', studentId)
    .get();

  return snap.docs.some((doc) => {
    const inscripcion = doc.data();
    return inscripcion.courseId === courseId && inscripcion.isDeleted !== true;
  });
}

async function main() {
  const [courseId, email] = process.argv.slice(2);

  if (!courseId || !email) {
    console.error(
      'Uso: node scripts/inscribirAlumnoCurso.js <courseId> <emailAlumno>'
    );
    process.exit(1);
  }

  const alumno = await buscarAlumnoPorEmail(email);

  const cursoSnap = await db.collection('courses').doc(courseId).get();
  if (!cursoSnap.exists) {
    throw new Error(`El curso "${courseId}" no existe.`);
  }

  const curso = cursoSnap.data();
  if (curso.isDeleted === true) {
    throw new Error(`El curso "${courseId}" está eliminado lógicamente.`);
  }

  if (await yaEstaInscrito(alumno.id, courseId)) {
    console.log(
      `ℹ️  El alumno ${alumno.name || email} ya está inscrito en ${curso.nombre || courseId}.`
    );
    return;
  }

  const ref = db.collection('enrollments').doc();

  await ref.set({
    studentId: alumno.id,
    courseId,
    grade: null,
    attendance: 100,
    createdAt: new Date(),
    isDeleted: false,
  });

  console.log(`Curso: ${curso.nombre || courseId}`);
  console.log(`Alumno: ${alumno.name || email} (${alumno.id})`);
  console.log(`✅ Inscripción creada con ID: ${ref.id}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
