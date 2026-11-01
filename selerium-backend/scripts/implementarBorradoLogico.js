const { db } = require('./firebase');

// Lista de todas las colecciones que queremos blindar
const colecciones = [
  'users',
  'courses',
  'enrollments',
  'assignments',
  'submissions',
  'messages',
  'announcements',
  'calendarEvents',
  'schedules',
  'libraryResources'
];

async function aplicarBorradoLogico() {
  try {
    console.log('🚀 Iniciando actualización masiva...');

    for (const nombreColeccion of colecciones) {
      const snapshot = await db.collection(nombreColeccion).get();
      
      if (snapshot.empty) {
        console.log(`⚠️ La colección ${nombreColeccion} está vacía, saltando...`);
        continue;
      }

      const batch = db.batch();
      let contador = 0;

      snapshot.forEach(doc => {
        // Solo lo actualizamos si no tiene el campo ya (por si lo corremos dos veces)
        if (doc.data().isDeleted === undefined) {
          batch.update(doc.ref, { isDeleted: false });
          contador++;
        }
      });

      if (contador > 0) {
        await batch.commit();
        console.log(`✅ ${contador} documentos blindados en la colección: ${nombreColeccion}`);
      } else {
        console.log(`✔️ La colección ${nombreColeccion} ya estaba actualizada.`);
      }
    }

    console.log('🎉 ¡Todas las colecciones están listas para el Borrado Lógico!');
  } catch (error) {
    console.error('❌ Error en el proceso:', error);
  }
}

aplicarBorradoLogico().then(() => process.exit(0));