const { db } = require('./firebase');

async function crearHorarios() {
  try {
    const horarios = [
      {
        courseId: 'curso_matematicas_101',
        group: 'A',
        classroom: 'Aula 302',
        // Guardamos los días como un objeto dentro del mismo documento
        schedule: {
          monday: { start: '08:00', end: '10:00' },
          wednesday: { start: '08:00', end: '10:00' },
          friday: { start: '10:00', end: '12:00' }
        },
        createdAt: new Date()
      },
      {
        courseId: 'curso_biologia_102',
        group: 'A',
        classroom: 'Laboratorio 1',
        schedule: {
          tuesday: { start: '10:00', end: '12:00' },
          thursday: { start: '10:00', end: '12:00' }
        },
        createdAt: new Date()
      }
    ];

    for (const horario of horarios) {
      await db.collection('schedules').add(horario);
      console.log(`✅ Horario creado para el curso: ${horario.courseId}`);
    }
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

crearHorarios().then(() => process.exit(0));