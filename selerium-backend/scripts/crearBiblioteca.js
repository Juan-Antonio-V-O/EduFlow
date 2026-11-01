const { db } = require('./firebase');

async function crearRecursos() {
  try {
    const recursos = [
      {
        title: 'Cálculo de una Variable (Libro)',
        description: 'Libro de texto oficial para la materia de Matemáticas.',
        type: 'libro', // libro, apunte, video
        courseId: 'curso_matematicas_101',
        // URL de prueba (cuando activen Storage, esta será la URL real)
        fileUrl: 'https://www.ejemplo.com/libro-calculo.pdf', 
        coverUrl: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e', // Imagen de portada
        uploadedBy: 'uid_profesor_001',
        createdAt: new Date()
      },
      {
        title: 'Apuntes de Biología Celular',
        description: 'Resumen de la primera unidad en PDF.',
        type: 'apunte',
        courseId: 'curso_biologia_102',
        fileUrl: 'https://www.ejemplo.com/apuntes-biologia.pdf',
        coverUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d',
        uploadedBy: 'uid_profesor_001',
        createdAt: new Date()
      },
      {
        title: 'Video: Introducción al Álgebra',
        description: 'Clase grabada del tema 1.',
        type: 'video',
        courseId: 'curso_matematicas_101',
        fileUrl: 'https://www.youtube.com/watch?v=ejemplo',
        coverUrl: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb',
        uploadedBy: 'uid_profesor_001',
        createdAt: new Date()
      }
    ];

    for (const recurso of recursos) {
      await db.collection('libraryResources').add(recurso);
      console.log(`✅ Recurso agregado: ${recurso.title}`);
    }
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

crearRecursos().then(() => process.exit(0));