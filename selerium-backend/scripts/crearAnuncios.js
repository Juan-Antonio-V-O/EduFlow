const { db } = require('./firebase');

async function crearAnuncios() {
  try {
    // Buscamos un profesor y un alumno reales para las pruebas
    const profesores = await db.collection('users').where('role', '==', 'teacher').limit(1).get();
    const alumnos = await db.collection('users').where('role', '==', 'student').limit(1).get();

    const teacherId = profesores.empty ? 'uid_profesor_001' : profesores.docs[0].id;
    const studentId = alumnos.empty ? 'uid_alumno_001' : alumnos.docs[0].id;

    const anuncios = [
      {
        title: 'Bienvenidos al Ciclo Escolar',
        content: 'Les damos la bienvenida a este nuevo semestre. Recuerden revisar sus horarios.',
        authorId: 'admin_001',
        targetRole: 'all', // Todos lo ven
        createdAt: new Date(),
        expiresAt: null
      },
      {
        title: 'Examen de Matemáticas',
        content: 'El examen de la unidad 1 será el próximo viernes. No falten.',
        authorId: teacherId,
        targetRole: 'student', // Solo alumnos
        createdAt: new Date(),
        expiresAt: new Date('2026-11-15T23:59:59')
      },
      {
        title: 'Junta de Profesores',
        content: 'Reunión obligatoria en la sala de juntas a las 3 PM.',
        authorId: 'admin_001',
        targetRole: 'teacher', // Solo profes
        createdAt: new Date(),
        expiresAt: null
      }
    ];

    for (const anuncio of anuncios) {
      await db.collection('announcements').add(anuncio);
      console.log(`✅ Anuncio creado: ${anuncio.title}`);
    }
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

crearAnuncios().then(() => process.exit(0));