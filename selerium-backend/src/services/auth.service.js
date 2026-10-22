// src/services/auth.service.js
// ============================================================
// CAPA DE SERVICIOS - Lógica de negocio de Autenticación
// El servicio NO sabe nada de HTTP (sin req/res).
// Solo recibe datos, los procesa y devuelve un resultado.
// ============================================================

// Importamos la conexión a Firebase. Si MOCK_MODE=true, db y auth serán null.
const { db, auth } = require('../config/firebase');

// Lista blanca de roles que tienen permiso de acceder a la plataforma.
// Para agregar 'Coordinador' en el futuro: ['Alumno', 'Profesor', 'Coordinador']
const ROLES_PERMITIDOS = ['Alumno', 'Profesor'];

// ============================================================
// DATOS SIMULADOS (Solo se usan cuando MOCK_MODE=true)
// Replican exactamente la estructura de un documento en
// la colección 'users' de Firestore.
// ============================================================
const MOCK_USERS = [
  {
    id: 'mock-uid-001',       // Simula el ID automático que genera Firestore
    name: 'Ana García',
    email: 'alumno@escuela.edu',
    matricula: 'A2024001',
    role: 'Alumno',
    isActivated: false        // false = primer login, pedirá cambiar contraseña
  },
  {
    id: 'mock-uid-002',
    name: 'Carlos Mendoza',
    email: 'alumno2@escuela.edu',
    matricula: 'A2024002',
    role: 'Alumno',
    isActivated: true         // true = cuenta activa, acceso directo al campus
  },
  {
    id: 'mock-uid-003',
    name: 'Prof. Laura Torres',
    email: 'profesor@escuela.edu',
    matricula: 'P2024001',
    role: 'Profesor',
    isActivated: true
  }
];

// ============================================================
// FUNCIÓN AUXILIAR: Buscar un usuario dentro de MOCK_USERS
// Recibe el identificador ya limpio (sin espacios)
// y devuelve el objeto del usuario o null si no existe.
// ============================================================
const findMockUser = (cleanIdentifier) => {
  if (cleanIdentifier.includes('@')) {
    // Si tiene '@' buscamos por correo. toLowerCase evita errores por mayúsculas.
    return MOCK_USERS.find(u => u.email === cleanIdentifier.toLowerCase()) || null;
  } else {
    // Si no tiene '@' buscamos por matrícula. toUpperCase normaliza A2024001 o a2024001.
    return MOCK_USERS.find(u => u.matricula === cleanIdentifier.toUpperCase()) || null;
  }
};

/**
 * loginService - Lógica principal del inicio de sesión.
 *
 * Flujo:
 * 1. Limpia el identificador recibido.
 * 2. Si MOCK_MODE=true → busca en MOCK_USERS.
 * 3. Si MOCK_MODE=false → consulta Firestore real.
 * 4. Valida que el rol esté permitido.
 * 5. Si isActivated=false → indica al controlador que requiere activación.
 * 6. Si isActivated=true  → devuelve los datos del usuario para el Dashboard.
 *
 * @param {string} identifier - Correo institucional o matrícula
 * @param {string} password   - Contraseña enviada (aún no verificada con hash)
 * @returns {object}          - Objeto con status y datos del usuario
 */
const loginService = async (identifier, password) => {
  // .trim() elimina espacios accidentales al inicio/final: "  A2024001 " → "A2024001"
  const cleanIdentifier = identifier.trim();

  // ==================================================================
  // RAMA A: MODO SIMULACIÓN (MOCK_MODE=true en el .env)
  // No toca Firebase. Busca en el arreglo MOCK_USERS en memoria.
  // ==================================================================
  if (process.env.MOCK_MODE === 'true') {

    // Buscamos el usuario usando la función auxiliar
    const userData = findMockUser(cleanIdentifier);

    // Si no encontró ningún usuario con ese correo o matrícula
    if (!userData) {
      // 'throw new Error' interrumpe la función y manda el error
      // al bloque catch del controlador (auth.controller.js)
      throw new Error('Usuario no encontrado.');
    }

    // Verificamos que el rol del usuario esté en nuestra lista blanca
    if (!ROLES_PERMITIDOS.includes(userData.role)) {
      throw new Error(`Acceso denegado: El rol '${userData.role}' no está permitido.`);
    }

    // Si la cuenta NO ha sido activada → es primer inicio de sesión
    if (!userData.isActivated) {
      return {
        status: 'REQUIERES_ACTIVACION',
        message: 'Primer inicio de sesión detectado. Debe cambiar su contraseña.',
        userId: userData.id,       // El controlador lo enviará al frontend
        email: userData.email,
        matricula: userData.matricula,
        role: userData.role
      };
    }

    // Si todo está bien → login exitoso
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
  // RAMA B: MODO REAL (MOCK_MODE=false → Firebase conectado)
  // Consulta la colección 'users' en Firestore.
  // ==================================================================
  let userSnapshot;

  if (cleanIdentifier.includes('@')) {
    // Consulta a Firestore: busca documentos donde email == el valor ingresado
    userSnapshot = await db.collection('users')
      .where('email', '==', cleanIdentifier.toLowerCase())
      .get();
  } else {
    const matricula = cleanIdentifier.toUpperCase();

    // Validación de prefijo antes de consultar Firestore (ahorra una llamada innecesaria)
    if (!matricula.startsWith('A') && !matricula.startsWith('P')) {
      throw new Error('Matrícula inválida. Debe iniciar con A (Alumno) o P (Profesor).');
    }

    userSnapshot = await db.collection('users')
      .where('matricula', '==', matricula)
      .get();
  }

  // .empty es una propiedad de Firestore: true si la consulta no devolvió documentos
  if (userSnapshot.empty) {
    throw new Error('Usuario no encontrado.');
  }

  // Extraemos el ID y los datos del primer (y único) documento encontrado
  let userData = null;
  let userId = null;

  userSnapshot.forEach(doc => {
    userId = doc.id;       // ID único del documento en Firestore
    userData = doc.data(); // Objeto con todos los campos del documento
  });

  // Verificamos el rol contra la lista blanca
  if (!ROLES_PERMITIDOS.includes(userData.role)) {
    throw new Error(`Acceso denegado: El rol '${userData.role}' no tiene permiso de acceso.`);
  }

  // Evaluamos si es primer acceso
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

  // Login exitoso con Firebase real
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
 *
 * Flujo:
 * 1. Valida que la nueva contraseña tenga mínimo 6 caracteres.
 * 2. Si MOCK_MODE=true → actualiza isActivated en MOCK_USERS en memoria.
 * 3. Si MOCK_MODE=false → actualiza contraseña en Firebase Auth y
 *    marca isActivated=true en el documento de Firestore.
 *
 * @param {string} userId      - ID del documento en Firestore (o mock)
 * @param {string} newPassword - Nueva contraseña elegida por el usuario
 * @returns {object}           - Objeto con status y mensaje de confirmación
 */
const activateAccountService = async (userId, newPassword) => {
  // Firebase Authentication exige mínimo 6 caracteres para cualquier contraseña
  if (newPassword.length < 6) {
    throw new Error('La nueva contraseña debe tener al menos 6 caracteres.');
  }

  // ==================================================================
  // RAMA A: MODO SIMULACIÓN
  // ==================================================================
  if (process.env.MOCK_MODE === 'true') {
    // Buscamos el índice del usuario en el arreglo (necesitamos el índice para modificarlo)
    const userIndex = MOCK_USERS.findIndex(u => u.id === userId);

    if (userIndex === -1) {
      throw new Error('Usuario no encontrado.');
    }

    // Verificamos que no haya sido activado ya
    if (MOCK_USERS[userIndex].isActivated) {
      throw new Error('Esta cuenta ya ha sido activada anteriormente.');
    }

    // Actualizamos el arreglo en memoria (mientras el servidor esté corriendo)
    MOCK_USERS[userIndex].isActivated = true;

    return {
      status: 'ACTIVATED',
      message: 'Cuenta activada exitosamente. Ya puedes iniciar sesión con tu nueva contraseña.'
    };
  }

  // ==================================================================
  // RAMA B: MODO REAL
  // ==================================================================

  // .doc(userId) obtiene la referencia al documento específico por su ID
  const userRef = db.collection('users').doc(userId);
  const userDoc = await userRef.get();

  if (!userDoc.exists) {
    throw new Error('Usuario no encontrado.');
  }

  if (userDoc.data().isActivated) {
    throw new Error('Esta cuenta ya ha sido activada anteriormente. Por favor, inicia sesión normalmente.');
  }

  // Actualiza la contraseña en Firebase Authentication (el sistema de login)
  await auth.updateUser(userId, { password: newPassword });

  // Actualiza el documento en Firestore marcando la cuenta como activa
  // .update() solo modifica los campos indicados, sin borrar los demás
  await userRef.update({
    isActivated: true,
    activatedAt: new Date() // Registramos la fecha de activación como auditoría
  });

  return {
    status: 'ACTIVATED',
    message: 'Cuenta activada exitosamente. Ya puedes iniciar sesión con tu nueva contraseña.'
  };
};

// Exportamos ambas funciones para que el controlador pueda importarlas
module.exports = { loginService, activateAccountService };