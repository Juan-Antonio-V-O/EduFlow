const { db } = require('./firebase');

async function crearTarea() {
  try {
    // 1. Tomamos un curso que ya exista (el de Matemáticas que creamos antes)
    // En un caso real, esto vendría del req.body de tu compañero
    const courseId = 'curso_matematicas_101'; 
    
    // 2. Buscamos el ID de un profesor de prueba para asignarle la tarea
    const profesores = await db.collection('users').where('role', '==', 'teacher').limit(1).get();
    let teacherId = 'uid_profesor_001'; // Fallback por si acaso
    if (!profesores.empty) {
      teacherId = profesores.docs[0].id;
    }

    // 3. Creamos la tarea
    const tareaRef = db.collection('assignments').doc(); // ID autogenerado
    await tareaRef.set({
      courseId: courseId,
      teacherId: teacherId, // Quién la creó
      title: 'Ensayo sobre Álgebra Lineal',
      description: 'Subir un documento en PDF o Word con el ensayo de mínimo 3 cuartillas.',
      dueDate: new Date('2026-11-10T23:59:59'), // Fecha de entrega
      maxScore: 10, // Calificación máxima
      createdAt: new Date()
    });

    console.log('✅ Tarea creada con el ID:', tareaRef.id);
    
    // Imprimimos el ID para que lo guardes y lo uses en el siguiente script
    console.log('👉 IMPORTANTE: Guarda este ID para las pruebas de entrega.');

  } catch (error) {
    console.error('❌ Error creando tarea:', error);
  }
}

crearTarea().then(() => process.exit(0));