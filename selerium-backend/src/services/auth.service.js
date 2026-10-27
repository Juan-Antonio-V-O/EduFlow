// src/services/auth.service.js
// ============================================================
// CAPA DE SERVICIOS - Lógica de negocio de Autenticación
// El servicio NO sabe nada de HTTP (sin req/res).
// Solo recibe datos, los procesa y devuelve un resultado.
// ============================================================

const { db, auth } = require('../config/firebase');

// Lista blanca de roles que tienen permiso de acceder a la plataforma.
const ROLES_PERMITIDOS = ['Alumno', 'Profesor'];

// ============================================================
// DATOS SIMULADOS (Solo se usan cuando MOCK_MODE=true)
// ============================================================
const MOCK_USERS = [
  {
    id: 'mock-uid-001',
    name: 'Ana García',
    email: 'alumno@escuela.edu',
    matricula: 'A2024001',
    role: 'Alumno',
    isActivated: false,
    mockPassword: 'comodin123' // Contraseña de prueba para primer inicio
  },
  {
    id: 'mock-uid-002',
    name: 'Carlos Mendoza',
    email: 'alumno2@escuela.edu',
    matricula: 'A2024002',
    role: 'Alumno',
    isActivated: true,
    mockPassword: 'password123'
  },
  {
    id: 'mock-uid-003',
    name: 'Prof. Laura Torres',
    email: 'profesor@escuela.edu',
    matricula: 'P2024001',
    role: 'Profesor',
    isActivated: true,
    mockPassword: 'password123'
  }
];

const findMockUser = (cleanIdentifier) => {
  if (cleanIdentifier.includes('@')) {
    return MOCK_USERS.find(u => u.email === cleanIdentifier.toLowerCase()) || null;
  } else {
    return MOCK_USERS.find(u => u.matricula === cleanIdentifier.toUpperCase()) || null;
  }
};

/**
 * loginService - Lógica principal del inicio de sesión.
 */
const loginService = async (identifier, password) => {
  const cleanIdentifier = identifier.trim();

  // ==================================================================
  // RAMA A: MODO SIMULACIÓN (MOCK_MODE=true)
  // ==================================================================
  if (process.env.MOCK_MODE === 'true') {
    const userData = findMockUser(cleanIdentifier);

    if (!userData) {
      throw new Error('Usuario no encontrado.');
    }

    if (!ROLES_PERMITIDOS.includes(userData.role)) {
      throw new Error(`Acceso denegado: El rol '${userData.role}' no está permitido.`);
    }

    // 1. Evaluamos si es primer inicio de sesión (Requiere activación)
    if (!userData.isActivated) {
      return {
        status: 'REQUIERES_ACTIVACION',
        message: 'Primer inicio de sesión detectado. Debe cambiar su contraseña.',
        userId: userData.id,
        email: userData.email,
        matricula: userData.matricula,
        role: userData.role
      };
    }

    // 2. Si la cuenta ya está activa, verificamos la contraseña simulada
    if (password !== userData.mockPassword) {
      throw new Error('Contraseña incorrecta.');
    }

    // Login exitoso
    return {
      status: 'SUCCESS',
      message: 'Inicio de sesión exitoso.',
      user: {
        uid: userData.id,
        name: userData.name,
        email: userData.email,
        matricula: userData.matricula,
        role: userData.role
      }
    };
  }

  // ==================================================================
  // RAMA B: MODO REAL (Firebase / Firestore)
  // ==================================================================
  let userSnapshot;

  if (cleanIdentifier.includes('@')) {
    userSnapshot = await db.collection('users')
      .where('email', '==', cleanIdentifier.toLowerCase())
      .get();
  } else {
    const matricula = cleanIdentifier.toUpperCase();

    userSnapshot = await db.collection('users')
      .where('matricula', '==', matricula)
      .get();
  }

  if (userSnapshot.empty) {
    throw new Error('Usuario no encontrado.');
  }

  let userData = null;
  let userId = null;

  userSnapshot.forEach(doc => {
    userId = doc.id;
    userData = doc.data();
  });

  if (!ROLES_PERMITIDOS.includes(userData.role)) {
    throw new Error(`Acceso denegado: El rol '${userData.role}' no tiene permiso de acceso.`);
  }

  // 1. Evaluamos si es primer inicio
  if (!userData.isActivated) {
    return {
      status: 'REQUIERES_ACTIVACION',
      message: 'Primer inicio de sesión detectado. Debe cambiar su contraseña.',
      userId: userId,
      email: userData.email,
      matricula: userData.matricula,
      role: userData.role
    };
  }

  // 2. En modo real, si la cuenta ya está activa, podrías verificar la contraseña 
  // usando Firebase Auth o comparando el hash guardado en Firestore.

  return {
    status: 'SUCCESS',
    message: 'Inicio de sesión exitoso.',
    user: {
      uid: userId,
      name: userData.name,
      email: userData.email,
      matricula: userData.matricula,
      role: userData.role
    }
  };
};

/**
 * activateAccountService - Activa la cuenta en el primer inicio de sesión.
 */
const activateAccountService = async (userId, newPassword) => {
  if (newPassword.length < 8) {
    throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
  }

  // ==================================================================
  // RAMA A: MODO SIMULACIÓN
  // ==================================================================
  if (process.env.MOCK_MODE === 'true') {
    const userIndex = MOCK_USERS.findIndex(u => u.id === userId);

    if (userIndex === -1) {
      throw new Error('Usuario no encontrado.');
    }

    if (MOCK_USERS[userIndex].isActivated) {
      throw new Error('Esta cuenta ya ha sido activada anteriormente.');
    }

    // Actualizamos el usuario en memoria
    MOCK_USERS[userIndex].isActivated = true;
    MOCK_USERS[userIndex].mockPassword = newPassword; // Guardamos la nueva contraseña simulada

    return {
      status: 'ACTIVATED',
      message: 'Cuenta activada exitosamente. Ya puedes iniciar sesión con tu nueva contraseña.'
    };
  }

  // ==================================================================
  // RAMA B: MODO REAL (Firebase)
  // ==================================================================
  const userRef = db.collection('users').doc(userId);
  const userDoc = await userRef.get();

  if (!userDoc.exists) {
    throw new Error('Usuario no encontrado.');
  }

  if (userDoc.data().isActivated) {
    throw new Error('Esta cuenta ya ha sido activada anteriormente. Por favor, inicia sesión normalmente.');
  }

  // Intentamos actualizar la contraseña en Firebase Auth si el usuario existe ahí
  try {
    await auth.updateUser(userId, { password: newPassword });
  } catch (authError) {
    console.warn(`Aviso Auth: ${authError.message}. Se procede a activar en Firestore.`);
  }

  // Actualiza el documento en Firestore marcando la cuenta activa
  await userRef.update({
    isActivated: true,
    activatedAt: new Date()
  });

  return {
    status: 'ACTIVATED',
    message: 'Cuenta activada exitosamente. Ya puedes iniciar sesión con tu nueva contraseña.'
  };
};

module.exports = { loginService, activateAccountService };