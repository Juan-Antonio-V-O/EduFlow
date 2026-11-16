// src/services/auth.service.js
// ============================================================
// CAPA DE SERVICIOS - Lógica de negocio de Autenticación
// ============================================================

const bcrypt = require('bcryptjs');
const { db, auth } = require('../config/firebase');
const { ApiError } = require('../utils/api-error');
const logger = require('../utils/logger');
const {
  esRolPermitido,
  normalizarUsuarioRegistro,
} = require('../models/user.model');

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
  // 1. Normalizar y validar los datos con el modelo centralizado.
  //    Lanza ApiError 400 con un mensaje claro si algo no cumple.
  const usuario = normalizarUsuarioRegistro({
    name,
    email,
    matricula,
    role,
    password,
  });

  const cleanName = usuario.name;
  const cleanEmail = usuario.email;
  const cleanMatricula = usuario.matricula;

  // ==================================================================
  // MODO SIMULACIÓN
  // ==================================================================
  if (process.env.MOCK_MODE === 'true') {
    const exists = MOCK_USERS.some(u => u.email === cleanEmail || u.matricula === cleanMatricula);
    if (exists) {
      throw new ApiError(
        409,
        'El correo o la matrícula ya se encuentran registrados.',
        'USER_ALREADY_REGISTERED'
      );
    }

    const newUser = {
      id: `mock-uid-${Date.now()}`,
      name: cleanName,
      email: cleanEmail,
      matricula: cleanMatricula,
      role: usuario.role,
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
    throw new ApiError(
      409,
      'El correo electrónico ya está registrado.',
      'EMAIL_ALREADY_REGISTERED'
    );
  }

  // Verificar que la matrícula no esté ya en Firestore
  const matriculaCheck = await db.collection('users').where('matricula', '==', cleanMatricula).get();
  if (!matriculaCheck.empty) {
    throw new ApiError(
      409,
      'La matrícula ya está registrada.',
      'MATRICULA_ALREADY_REGISTERED'
    );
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
      displayName: cleanName
    });
  } catch (authErr) {
    logger.warn(`Aviso Auth: ${authErr.message}. Procediendo con UID generado.`);
  }

  const userId = authUser ? authUser.uid : db.collection('users').doc().id;

  // Guardar documento en la colección 'users' de Firestore
  await db.collection('users').doc(userId).set({
    name: cleanName,
    email: cleanEmail,
    matricula: cleanMatricula,
    role: usuario.role,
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
      name: cleanName,
      email: cleanEmail,
      matricula: cleanMatricula,
      role: usuario.role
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
      throw new ApiError(401, 'Usuario no encontrado.', 'INVALID_CREDENTIALS');
    }

    if (!esRolPermitido(userData.role)) {
      throw new ApiError(
        403,
        `Acceso denegado: El rol '${userData.role}' no está permitido.`,
        'FORBIDDEN'
      );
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
      throw new ApiError(401, 'Contraseña incorrecta.', 'INVALID_CREDENTIALS');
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
    throw new ApiError(401, 'Usuario no encontrado.', 'INVALID_CREDENTIALS');
  }

  let userData = null;
  let userId = null;

  userSnapshot.forEach(doc => {
    userId = doc.id;
    userData = doc.data();
  });

  if (!esRolPermitido(userData.role)) {
    throw new ApiError(
      403,
      `Acceso denegado: El rol '${userData.role}' no tiene permiso de acceso.`,
      'FORBIDDEN'
    );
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
      throw new ApiError(401, 'Contraseña incorrecta.', 'INVALID_CREDENTIALS');
    }
  } else {
    throw new ApiError(
      401,
      'Contraseña incorrecta o cuenta sin inicializar.',
      'INVALID_CREDENTIALS'
    );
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
    throw new ApiError(
      400,
      'La nueva contraseña debe tener al menos 8 caracteres.',
      'VALIDATION_ERROR'
    );
  }

  // ==================================================================
  // RAMA A: MODO SIMULACIÓN
  // ==================================================================
  if (process.env.MOCK_MODE === 'true') {
    const userIndex = MOCK_USERS.findIndex(u => u.id === userId);

    if (userIndex === -1) {
      throw new ApiError(404, 'Usuario no encontrado.', 'USER_NOT_FOUND');
    }

    if (MOCK_USERS[userIndex].isActivated) {
      throw new ApiError(
        409,
        'Esta cuenta ya ha sido activada anteriormente.',
        'ALREADY_ACTIVATED'
      );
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
    throw new ApiError(404, 'Usuario no encontrado.', 'USER_NOT_FOUND');
  }

  if (userDoc.data().isActivated) {
    throw new ApiError(
      409,
      'Esta cuenta ya ha sido activada anteriormente. Por favor, inicia sesión normalmente.',
      'ALREADY_ACTIVATED'
    );
  }

  // Encriptar la nueva contraseña con bcrypt
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(newPassword, salt);

  // Intentamos actualizar la contraseña en Firebase Auth si el usuario existe ahí
  try {
    await auth.updateUser(userId, { password: newPassword });
  } catch (authError) {
    logger.warn(`Aviso Auth: ${authError.message}. Se procede a activar en Firestore.`);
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
