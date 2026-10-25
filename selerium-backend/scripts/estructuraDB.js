const { db } = require('../src/config/firebase');

async function crearEstructura() {
  try {
    // 1. Crear un Curso
    const cursoRef = db.collection('courses').doc('curso_matematicas_101');
    await cursoRef.set({
      nombre: 'Matemáticas 101',
      profesorId: 'uid_profesor_001', // Este sería el UID del profe
      descripcion: 'Álgebra básica',
      createdAt: new Date()
    });
    console.log('✅ Curso creado');

    // 2. Crear una Inscripción (Relación Alumno-Curso)
    const inscripcionRef = db.collection('enrollments').doc();
    await inscripcionRef.set({
      studentId: 'uid_prueba_001', // El alumno que creamos antes
      courseId: 'curso_matematicas_101',
      grade: 9.5,
      attendance: 100,
      createdAt: new Date()
    });
    console.log('✅ Inscripción creada');

    // 3. Crear un Mensaje (Para probar tiempo real)
    const mensajeRef = db.collection('messages').doc();
    await mensajeRef.set({
      senderId: 'uid_prueba_001',
      receiverId: 'uid_profesor_001',
      content: 'Hola profe, ¿cuándo es el examen?',
      timestamp: new Date(),
      read: false
    });
    console.log('✅ Mensaje creado');

    console.log('🎉 Base de datos estructurada correctamente');
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

crearEstructura().then(() => process.exit(0));