// Ojo aquí: la ruta cambió porque ahora firebase.js está en src/config/
const bcrypt = require('bcryptjs');
const { db, admin, auth } = require('./src/config/firebase');

const usuarios = [
    { email: 'profesor1@escuela.edu', password: 'Password123!', name: 'Carlos Ramírez', matricula: 'P1001', role: 'teacher' },
    { email: 'profesor2@escuela.edu', password: 'Password123!', name: 'Ana Gómez', matricula: 'P1002', role: 'teacher' },
    { email: 'alumno1@escuela.edu', password: 'Password123!', name: 'Luis Martínez', matricula: 'A2026001', role: 'student' },
    { email: 'alumno2@escuela.edu', password: 'Password123!', name: 'María Fernanda', matricula: 'A2026002', role: 'student' },
    { email: 'alumno3@escuela.edu', password: 'Password123!', name: 'Jorge Pérez', matricula: 'A2026003', role: 'student' },
    { email: 'alumno4@escuela.edu', password: '1234567!', name: 'Juan Pérez', matricula: 'A2026004', role: 'student' }
];

async function crearUsuarios() {
    // Verificamos que no estemos en MOCK MODE antes de intentar crear
    if (!admin || !auth) {
        console.error('⚠️ Estás en MOCK MODE. Cambia MOCK_MODE=false en tu .env para crear usuarios reales.');
        process.exit(1);
    }

    for (const user of usuarios) {
        try {
            // 1. Crear en Firebase Authentication
            const userRecord = await auth.createUser({
                email: user.email,
                password: user.password,
                displayName: user.name
            });

            // Generar hash de la contraseña con bcrypt
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash(user.password, salt);

            // 2. Guardar en Firestore
            await db.collection('users').doc(userRecord.uid).set({
                name: user.name,
                email: user.email,
                matricula: user.matricula,
                role: user.role,
                passwordHash: hashedPassword,
                isActivated: false,
                createdAt: new Date(),
                updatedAt: new Date()
            });

            console.log(`✅ ${user.name} (${user.role}) creado con UID: ${userRecord.uid}`);
        } catch (error) {
            console.error(`❌ Error creando a ${user.name}:`, error.message);
        }
    }
}

crearUsuarios().then(() => process.exit(0));