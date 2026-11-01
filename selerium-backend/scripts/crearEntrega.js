const { db } = require('./firebase');

async function crearEntrega() {
  try {
    const tareaId = 'PcwfEoHUabe4OOQ7JV2ey'; // <-- ¡CAMBIA ESTO!
    
    // Buscamos un alumno de prueba
    const alumnos = await db.collection('users').where('role', '==', 'student').limit(1).get();
    if (alumnos.empty) throw new Error('No hay alumnos en la BD');
    const alumnoId = alumnos.docs[0].id;

    // Creamos la entrega
    const entregaRef = db.collection('submissions').doc();
    await entregaRef.set({
      assignmentId: tareaId, // A qué tarea corresponde
      studentId: alumnoId, // Quién la entregó
      // AQUÍ IRÁ LA URL DE FIREBASE STORAGE EN EL FUTURO
      fileUrl: 'https://storage.googleapis.com/selerium-95536.appspot.com/ejemplo-tarea.pdf', 
      fileName: 'ensayo-juan.pdf',
      submittedAt: new Date(),
      grade: null, // El profesor aún no califica
      feedback: '' // Comentarios del profesor
    });

    console.log('✅ Entrega registrada para el alumno:', alumnoId);
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

crearEntrega().then(() => process.exit(0));