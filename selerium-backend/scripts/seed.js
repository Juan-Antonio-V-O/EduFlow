const { db } = require('../src/config/firebase');

async function crearUsuarioPrueba() {
  const uid = 'uid_prueba_001';
  await db.collection('users').doc(uid).set({
    name: 'Juan Pérez',
    email: 'juan@escuela.edu',
    matricula: 'A2024001',
    role: 'Alumno',
    isActivated: false,
    createdAt: new Date(),
    updatedAt: new Date()
  });
  console.log('✅ Usuario creado en Firestore');
}

crearUsuarioPrueba()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ Error:', error);
    process.exit(1);
  });