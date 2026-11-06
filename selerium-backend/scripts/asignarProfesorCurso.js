// scripts/asignarProfesorCurso.js
/**
 * Asigna un curso existente a un profesor real.
 *
 * ¿Por qué existe este script?
 * Los cursos creados por los scripts de prueba usan el UID ficticio
 * "uid_profesor_001", que no corresponde a ninguna cuenta real. P1 valida
 * que el profesor sea dueño del curso antes de crear tareas, así que esos
 * cursos deben migrarse a un profesor autenticable.
 *
 * Uso:
 *   node scripts/asignarProfesorCurso.js <courseId> <emailProfesor>
 *
 * Ejemplo:
 *   node scripts/asignarProfesorCurso.js curso_matematicas_101 profesor1@escuela.edu
 *
 * El script NO se ejecuta automáticamente: solo actualiza el curso indicado.
 */

const { db } = require('../src/config/firebase');

/**
 * Busca un usuario por correo y valida que sea profesor.
 *
 * @param {string} email
 * @returns {Promise<Object>} Documento del profesor con id.
 */
async function buscarProfesorPorEmail(email) {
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

  if (usuario.role !== 'teacher') {
    throw new Error(
      `El usuario "${email}" tiene rol "${usuario.role}", no "teacher".`
    );
  }

  return usuario;
}

async function main() {
  const [courseId, email] = process.argv.slice(2);

  if (!courseId || !email) {
    console.error(
      'Uso: node scripts/asignarProfesorCurso.js <courseId> <emailProfesor>'
    );
    process.exit(1);
  }

  const profesor = await buscarProfesorPorEmail(email);
  const cursoRef = db.collection('courses').doc(courseId);
  const cursoSnap = await cursoRef.get();

  if (!cursoSnap.exists) {
    throw new Error(`El curso "${courseId}" no existe.`);
  }

  const curso = cursoSnap.data();

  if (curso.isDeleted === true) {
    throw new Error(`El curso "${courseId}" está eliminado lógicamente.`);
  }

  const anterior = curso.profesorId || null;

  await cursoRef.update({
    profesorId: profesor.id,
    updatedAt: new Date(),
  });

  console.log(`Curso: ${curso.nombre || courseId}`);
  console.log(`Profesor anterior: ${anterior || '(sin asignar)'}`);
  console.log(`Profesor nuevo: ${profesor.name || email} (${profesor.id})`);
  console.log('✅ Curso actualizado correctamente.');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Error:', error.message);
    process.exit(1);
  });
