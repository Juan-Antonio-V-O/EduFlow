const { db } = require('./firebase');

async function actualizarTareas() {
  try {
    const tareas = await db.collection('assignments').get();
    
    if (tareas.empty) {
      console.log('No hay tareas para actualizar.');
      return;
    }

    const batch = db.batch(); // Usamos batch para actualizar todo de golpe (más rápido)

    tareas.forEach(doc => {
      batch.update(doc.ref, { attachmentUrl: null });
    });

    await batch.commit();
    console.log(`✅ ${tareas.size} tareas actualizadas con el campo attachmentUrl.`);
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

actualizarTareas().then(() => process.exit(0));