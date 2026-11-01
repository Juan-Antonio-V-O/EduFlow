const { db } = require('./firebase');

async function crearCursos() {
  try {
    const cursos = [
      {
        nombre: 'Biología Celular',
        profesorId: 'uid_profesor_001', // Reemplaza con un ID real de profe si quieres
        descripcion: 'Estudio de la célula y sus componentes.',
        coverUrl: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d',
        createdAt: new Date()
      },
      {
        nombre: 'Historia de España',
        profesorId: 'uid_profesor_001',
        descripcion: 'Desde la Edad Media hasta la actualidad.',
        coverUrl: 'https://images.unsplash.com/photo-1461360228754-6e81c478b882',
        createdAt: new Date()
      },
      {
        nombre: 'Lengua y Literatura',
        profesorId: 'uid_profesor_001',
        descripcion: 'Análisis literario y gramática avanzada.',
        coverUrl: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8',
        createdAt: new Date()
      }
    ];

    for (const curso of cursos) {
      await db.collection('courses').add(curso);
      console.log(`✅ Curso creado: ${curso.nombre}`);
    }
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

crearCursos().then(() => process.exit(0));