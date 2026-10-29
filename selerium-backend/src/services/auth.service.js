// src/services/auth.service.js
// ============================================================
// CAPA DE SERVICIOS - Lógica de negocio de Autenticación
// ============================================================

const bcrypt = require('bcryptjs');
const { db, auth } = require('../config/firebase');

// Lista blanca de roles que tienen permiso de acceder a la plataforma.
const ROLES_PERMITIDOS = ['student', 'teacher'];

// ============================================================
// DATOS SIMULADOS (Solo se usan cuando MOCK_MODE=true)
// ============================================================
const MOCK_USERS = [
  {
    id: 'mock-uid-001',
    name: 'Ana García',
    email: 'alumno@escuela.edu',
    matricula: 'A2024001',
    role: 'student',
    isActivated: false,
    mockPassword: 'comodin123'
  },
  {
    id: 'mock-uid-002',
    name: 'Carlos Mendoza',
    email: 'alumno2@escuela.edu',
    matricula: 'A2024002',
    role: 'student',
    isActivated: true,
    mockPassword: 'password123'
  },
  {
    id: 'mock-uid-003',
    name: 'Prof. Laura Torres',
    email: 'profesor@escuela.edu',
    matricula: 'P2024001',
    role: 'teacher',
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
 * registerService - Crea un nuevo usuario en Firebase Auth y Firestore.
 */
const registerService = async ({ name, email, matricula, role, password }) => {
  const cleanEmail = email.trim().toLowerCase();
  const cleanMatricula = matricula.trim().toUpperCase();

  // 1. Validar prefijo de matrícula
  if (!cleanMatricula.startsWith('A') && !cleanMatricula.startsWith('P')) {
    throw new Error('Matrícula inválida. Debe iniciar con A (Alumno) o P (Profesor).');
  }

  // 2. Validar rol
  if (!ROLES_PERMITIDOS.includes(role)) {
    throw new Error(`El rol '${role}' no está permitido.`);
  }

  // 3. Validar longitud de contraseña
  if (!password || password.length < 8) {
    throw new Error('La contraseña debe tener al menos 8 caracteres.');
  }

  // ==================================================================
  // MODO SIMULACIÓN
  // ==================================================================
  if (process.env.MOCK_MODE === 'true') {
    const exists = MOCK_USERS.some(u => u.email === cleanEmail || u.matricula === cleanMatricula);
    if (exists) {
      throw new Error('El correo o la matrícula ya se encuentran registrados.');
    }

    const newUser = {
      id: `mock-uid-${Date.now()}`,
      name: name.trim(),
      email: cleanEmail,
      matricula: cleanMatricula,
      role: role,
      isActivated: true,
      mockPassword: password
    };
    MOCK_USERS.push(newUser);

    return {
      status: 'SUCCESS',
      message: 'Usuario registrado exitosamente (Modo Simulación).',
      user: {
        uid: newUser.id,
        name: newUser.name,
        email: newUser.email,
        matricula: newUser.matricula,
        role: newUser.role
      }
    };
  }

  // ==================================================================
  // MODO REAL: Firebase Auth + Firestore
  // ==================================================================

  // Verificar que el correo no esté ya en Firestore
  const emailCheck = await db.collection('users').where('email', '==', cleanEmail).get();
  if (!emailCheck.empty) {
    throw new Error('El correo electrónico ya está registrado.');
  }

  // Verificar que la matrícula no esté ya en Firestore
  const matriculaCheck = await db.collection('users').where('matricula', '==', cleanMatricula).get();
  if (!matriculaCheck.empty) {
    throw new Error('La matrícula ya está registrada.');
  }

  // Encriptar contraseña con bcrypt para guardarla segura en Firestore
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  // Crear usuario en Firebase Authentication
  let authUser = null;
  try {
    authUser = await auth.createUser({
      email: cleanEmail,
      password: password,
      displayName: name.trim()
    });
  } catch (authErr) {
    console.warn(`Aviso Auth: ${authErr.message}. Procediendo con UID generado.`);
  }

  const userId = authUser ? authUser.uid : db.collection('users').doc().id;

  // Guardar documento en la colección 'users' de Firestore
  await db.collection('users').doc(userId).set({
    name: name.trim(),
    email: cleanEmail,
    matricula: cleanMatricula,
    role: role,
    passwordHash: hashedPassword,
    isActivated: true,
    createdAt: new Date(),
    updatedAt: new Date()
  });

  return {
    status: 'SUCCESS',
    message: 'Usuario registrado exitosamente en Selerium.',
    user: {
      uid: userId,
      name: name.trim(),
      email: cleanEmail,
      matricula: cleanMatricula,
      role: role
    }
  };
};

/**
 * loginService - Inicio de sesión con verificación real de contraseña.
 */
const loginService = async (identifier, password) => {
  const cleanIdentifier = identifier.trim();

  // ==================================================================
  // RAMA A: MODO SIMULACIÓN
  // ==================================================================
  if (process.env.MOCK_MODE === 'true') {
    const userData = findMockUser(cleanIdentifier);

    if (!userData) {
      throw new Error('Usuario no encontrado.');
    }

    if (!ROLES_PERMITIDOS.includes(userData.role)) {
      throw new Error(`Acceso denegado: El rol '${userData.role}' no está permitido.`);
    }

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

    if (password !== userData.mockPassword) {
      throw new Error('Contraseña incorrecta.');
    }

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

  // 1. Evaluamos si es primer inicio (requiere activación)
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

  // 2. Verificación estricta de contraseña con bcrypt
  if (userData.passwordHash) {
    const isValid = await bcrypt.compare(password, userData.passwordHash);
    if (!isValid) {
      throw new Error('Contraseña incorrecta.');
    }
  } else {
    throw new Error('Contraseña incorrecta o cuenta sin inicializar.');
  }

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
 * activateAccountService - Activa la cuenta y guarda el hash seguro de la nueva contraseña.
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

    MOCK_USERS[userIndex].isActivated = true;
    MOCK_USERS[userIndex].mockPassword = newPassword;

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

  // Encriptar la nueva contraseña con bcrypt
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(newPassword, salt);

  // Intentamos actualizar la contraseña en Firebase Auth si el usuario existe ahí
  try {
    await auth.updateUser(userId, { password: newPassword });
  } catch (authError) {
    console.warn(`Aviso Auth: ${authError.message}. Se procede a activar en Firestore.`);
  }

  // Actualiza el documento en Firestore marcando la cuenta activa y guardando el hash
  await userRef.update({
    passwordHash: hashedPassword,
    isActivated: true,
    activatedAt: new Date()
  });

  return {
    status: 'ACTIVATED',
    message: 'Cuenta activada exitosamente. Ya puedes iniciar sesión con tu nueva contraseña.'
  };
};

module.exports = { loginService, activateAccountService, registerService };
