const { db } = require('./firebase');

async function crearPerfilesProfesores() {
  try {
    // Buscamos a los usuarios que tengan el rol 'teacher'
    const profesores = await db.collection('users').where('role', '==', 'teacher').get();

    if (profesores.empty) {
      console.log('⚠️ No hay profesores registrados aún en la colección users.');
      return;
    }

    // Creamos su perfil extendido en la nueva colección
    for (const doc of profesores.docs) {
      await db.collection('teacherProfiles').doc(doc.id).set({
        userId: doc.id,
        nombre: doc.data().name,
        especialidad: 'Por definir',
        createdAt: new Date()
      });
      console.log(`✅ Perfil de profesor creado: ${doc.data().name}`);
    }
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

crearPerfilesProfesores().then(() => process.exit(0));