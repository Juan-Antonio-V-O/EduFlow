const { db } = require('./firebase');

async function crearEventos() {
  try {
    const eventos = [
      {
        title: 'Examen de Matemáticas (U1)',
        description: 'Evaluación de álgebra lineal.',
        date: new Date('2026-11-13T09:00:00'),
        type: 'exam', // 'exam', 'assignment', 'holiday'
        courseId: 'curso_matematicas_101',
        targetRole: 'student',
        createdBy: 'uid_profesor_001'
      },
      {
        title: 'Entrega de Ensayo',
        description: 'Subir el ensayo en formato PDF.',
        date: new Date('2026-11-10T23:59:59'),
        type: 'assignment',
        courseId: 'curso_matematicas_101',
        targetRole: 'student',
        createdBy: 'uid_profesor_001'
      },
      {
        title: 'Día Festivo (Revolución)',
        description: 'No hay clases en toda la universidad.',
        date: new Date('2026-11-20T00:00:00'),
        type: 'holiday',
        courseId: null, // Aplica a todos
        targetRole: 'all',
        createdBy: 'admin_001'
      }
    ];

    for (const evento of eventos) {
      await db.collection('calendarEvents').add(evento);
      console.log(`✅ Evento creado: ${evento.title}`);
    }
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

crearEventos().then(() => process.exit(0));