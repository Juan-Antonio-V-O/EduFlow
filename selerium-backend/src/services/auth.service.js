// src/services/auth.service.js

// 1. Importamos la conexión a la base de datos Firestore y el servicio de Auth de Firebase
const { db, auth } = require("../config/firebase");

// 2. Definimos una "lista blanca" (whitelist) de roles permitidos en el sistema actualmente.
// Si en el futuro agregas 'Coordinador', solo lo agregas aquí: ['Alumno', 'Profesor', 'Coordinador'].
const ROLES_PERMITIDOS = ['Alumno', 'Profesor'];

/**
 * Función encargada de la lógica de negocio del inicio de sesión.
 * @param {string} identifier - Puede ser el correo o la matrícula del usuario.
 * @param {string} password - Contraseña enviada por el usuario.
 */
const loginService = async (identifier, password) => {
  // .trim() elimina espacios en blanco accidentales al inicio y al final (ej: " A123 " -> "A123")
  const cleanIdentifier = identifier.trim();

  // Variable donde guardaremos el resultado de la consulta a la base de datos
  let userSnapshot;

  // =========================================================================
  // PASO 1: DETECTAR SI ES CORREO O MATRÍCULA
  // =========================================================================
  if (cleanIdentifier.includes('@')) {
    // Si contiene un '@', deducimos que es un correo electrónico.
    // .toLowerCase() normaliza el correo a minúsculas (ej: "Juan@Mail.com" -> "juan@mail.com")
    // db.collection('users').where(...) consulta Firestore buscando coincidencia en el campo 'email'
    userSnapshot = await db.collection('users')
      .where('email', '==', cleanIdentifier.toLowerCase())
      .get();
  } else {
    // Si NO contiene '@', asumimos que el usuario escribió su matrícula.
    // .toUpperCase() pasa las letras a mayúsculas (ej: "a12345" -> "A12345")
    const matricula = cleanIdentifier.toUpperCase();

    // Validamos el prefijo de la matrícula según la regla de negocio:
    // 'A' para Alumno, 'P' para Profesor.
    if (!matricula.startsWith('A') && !matricula.startsWith('P')) {
      // Si no empieza con A ni con P, lanzamos un error inmediatamente
      throw new Error('Matrícula inválida. Debe iniciar con A (Alumno) o P (Profesor).');
    }

    // Buscamos en Firestore por el campo 'matricula'
    userSnapshot = await db.collection('users')
      .where('matricula', '==', matricula)
      .get();
  }

  // =========================================================================
  // PASO 2: VERIFICAR SI ENCONTRAMOS AL USUARIO EN FIRESTORE
  // =========================================================================
  // .empty es una propiedad booleana de Firestore que indica si la consulta no devolvió documentos
  if (userSnapshot.empty) {
    // Lanzar un Error interrumpe la función y salta directo al bloque 'catch' del controlador
    throw new Error('Usuario no encontrado.');
  }

  // =========================================================================
  // PASO 3: EXTRAER LOS DATOS DEL DOCUMENTO
  // =========================================================================
  let userData = null;
  let userId = null;

  // Como .where() devuelve un conjunto de resultados (aunque sea solo 1),
  // recorremos el snapshot para extraer el ID del documento y sus datos (doc.data())
  userSnapshot.forEach(doc => {
    userId = doc.id;       // El identificador único del documento en Firestore
    userData = doc.data(); // El objeto con los campos: { name, email, role, isActivated, ... }
  });

  // =========================================================================
  // PASO 4: VALIDAR EL ROL DEL USUARIO
  // =========================================================================
  // .includes() revisa si el rol del usuario está dentro de nuestro arreglo ROLES_PERMITIDOS
  if (!ROLES_PERMITIDOS.includes(userData.role)) {
    throw new Error(`Acceso denegado: El rol '${userData.role}' no tiene permiso de acceso.`);
  }

  // =========================================================================
  // PASO 5: EVALUAR ACTIVACIÓN DE CUENTA (PRIMER INICIO DE SESIÓN)
  // =========================================================================
  // Si 'isActivated' es false (o falsy), significa que el usuario aún debe cambiar su contraseña provisional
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

  // =========================================================================
  // PASO 6: INICIO DE SESIÓN EXITOSO (CUENTA YA ACTIVA)
  // =========================================================================
  // Retornamos un objeto limpio sin exponer datos sensibles (como hashes de contraseñas si existieran)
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

/*
 * Servicio para activar la cuenta de un usuario cambiando su contraseña temporal.
 * @param {string} userId - El ID del documento del usuario en Firestore/Firebase Auth.
 * @param {string} newPassword - La nueva contraseña elegida por el usuario.
 */
const activateAccountService = async (userId, newPassword) => {
  // 1. Validad la longitud mínima de la nueva cntraseña (Firebase Auth exige mínimo 8 caracteres)
  if (newPassword.length < 8) {
    throw new Error('La nueva contraseña debe tener al menos 8 caracteres.');
  }

  // 2. Buscar el documento del susuario en Firestore por su ID directo
  const userRef = db.collection('users').doc(userId);
  const userDoc = await userRef.get();

  //Si no existe el documento
  if (!userDoc.exists) {
    throw new Error('Usuario no encontrado.');
  }

  // 3. Verificar si la cuenta ya estaba ativa
  if (userDoc.isActivated) {
    throw new Error('La cuenta ya está activada. Por favor inicie secuón normalmente.');
  }

  //4. Actualizar la contraseña en el sistema de autenticación de Firebase
  //auth.updateUser() cambia la contraseña en Firebase Authentication
  await auth.updateUser(userId, { password: newPassword });

  // 5. Actualizar el estado en Firestore a 'isActivated: true'
  await userRef.update({ isActivated: true, activatedAt: new Date() }); // Guardamos la fecha de activación con nrew Date()

  return {
    status: 'SUCCESS',
    message: 'Cuenta activada exitosamente. Ahora puede iniciar sesión con su nueva contraseña.'
  };
};

// Exportamos la función para que el controlador pueda utilizarla
module.exports = { loginService, activateAccountService };