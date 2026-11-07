// src/services/perfil.service.js
/**
 * Lógica de negocio del perfil del usuario autenticado.
 *
 * Responsabilidades:
 *  - Consultar el perfil público del usuario (sin passwordHash).
 *  - Actualizar el nombre visible.
 *  - Cambiar la contraseña verificando primero la contraseña actual.
 *
 * El correo, la matrícula y el rol son inmutables desde este módulo: se usan
 * para iniciar sesión y para autorizar, así que un cambio accidental podría
 * dejar la cuenta inaccesible o con permisos incorrectos.
 *
 * La contraseña se guarda con bcrypt en Firestore (igual que en auth.service)
 * y, cuando el usuario existe en Firebase Auth, también se actualiza allí.
 */

const bcrypt = require('bcryptjs');
const { db, auth } = require('../config/firebase');
const { ApiError } = require('../utils/api-error');
const { aISO } = require('../utils/serializar');

const COLECCION_USUARIOS = 'users';

// Límites de validación.
const MAX_NOMBRE = 150;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;

// Campos que el usuario NO puede modificar desde /api/auth/me.
const CAMPOS_INMUTABLES = [
  'uid',
  'id',
  'email',
  'matricula',
  'role',
  'passwordHash',
  'isActivated',
];

/**
 * Falla rápido si el servidor corre en MOCK_MODE (sin Firestore).
 * El perfil necesita persistencia real; es mejor devolver 503 que simular
 * cambios que luego no existen.
 */
function asegurarFirestore() {
  if (!db) {
    throw new ApiError(
      503,
      'Firestore no está disponible porque el servidor está en MOCK_MODE.',
      'FIRESTORE_UNAVAILABLE'
    );
  }
}

/**
 * Una entidad está visible si no fue borrada lógicamente.
 * Los documentos antiguos pueden no tener isDeleted; se consideran visibles.
 *
 * @param {Object} datos
 * @returns {boolean}
 */
function esVisible(datos) {
  return Boolean(datos) && datos.isDeleted !== true;
}

/**
 * Obtiene el documento interno del usuario o null si no existe.
 *
 * @param {string} uid
 * @returns {Promise<Object|null>}
 */
async function obtenerUsuarioInterno(uid) {
  asegurarFirestore();
  if (!uid) return null;

  const snap = await db.collection(COLECCION_USUARIOS).doc(uid).get();
  if (!snap.exists) return null;

  return { ...snap.data(), id: snap.id };
}

/**
 * Valida y normaliza un texto obligatorio.
 *
 * @param {*} valor
 * @param {string} campo
 * @param {number} maxLongitud
 * @returns {string}
 */
function textoRequerido(valor, campo, maxLongitud) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw new ApiError(
      400,
      `El campo "${campo}" es obligatorio.`,
      'VALIDATION_ERROR'
    );
  }

  const texto = valor.trim();
  if (texto.length > maxLongitud) {
    throw new ApiError(
      400,
      `El campo "${campo}" no puede superar ${maxLongitud} caracteres.`,
      'VALIDATION_ERROR'
    );
  }
  return texto;
}

/**
 * Convierte un usuario de Firestore en un perfil público.
 * Nunca incluye passwordHash ni otros datos internos de autenticación.
 *
 * @param {Object} usuario Documento plano con id.
 * @returns {Object}
 */
function serializarPerfil(usuario) {
  return {
    uid: usuario.id,
    name: typeof usuario.name === 'string' ? usuario.name : '',
    email: typeof usuario.email === 'string' ? usuario.email : '',
    matricula: typeof usuario.matricula === 'string' ? usuario.matricula : '',
    role: typeof usuario.role === 'string' ? usuario.role : '',
    isActivated: usuario.isActivated === true,
    createdAt: aISO(usuario.createdAt),
    updatedAt: aISO(usuario.updatedAt),
  };
}

/**
 * Devuelve el perfil del usuario autenticado.
 *
 * @param {string} uid
 * @returns {Promise<Object>}
 */
async function obtenerPerfil(uid) {
  if (!uid) {
    throw new ApiError(
      401,
      'Token no proporcionado. Inicia sesión nuevamente.',
      'UNAUTHORIZED'
    );
  }

  const usuario = await obtenerUsuarioInterno(uid);

  if (!usuario || !esVisible(usuario)) {
    throw new ApiError(404, 'Usuario no encontrado.', 'USER_NOT_FOUND');
  }

  return serializarPerfil(usuario);
}

/**
 * Actualiza el nombre visible del usuario autenticado.
 * Cualquier intento de modificar un campo inmutable se rechaza explícitamente.
 *
 * @param {string} uid
 * @param {Object} cambios
 * @returns {Promise<Object>} Perfil actualizado.
 */
async function actualizarPerfil(uid, cambios = {}) {
  if (!uid) {
    throw new ApiError(
      401,
      'Token no proporcionado. Inicia sesión nuevamente.',
      'UNAUTHORIZED'
    );
  }

  const camposProhibidos = CAMPOS_INMUTABLES.filter(
    (campo) => cambios[campo] !== undefined
  );

  if (camposProhibidos.length > 0) {
    throw new ApiError(
      400,
      `No se pueden modificar estos campos: ${camposProhibidos.join(', ')}.`,
      'PROFILE_FIELD_IMMUTABLE'
    );
  }

  if (cambios.name === undefined) {
    throw new ApiError(
      400,
      'No se enviaron campos válidos para actualizar.',
      'VALIDATION_ERROR'
    );
  }

  const name = textoRequerido(cambios.name, 'name', MAX_NOMBRE);
  const usuario = await obtenerUsuarioInterno(uid);

  if (!usuario || !esVisible(usuario)) {
    throw new ApiError(404, 'Usuario no encontrado.', 'USER_NOT_FOUND');
  }

  const ahora = new Date();

  await db.collection(COLECCION_USUARIOS).doc(uid).update({
    name,
    updatedAt: ahora,
  });

  // Mantener sincronizado el nombre en Firebase Auth cuando la cuenta existe
  // allí. Si falla, Firestore sigue siendo la fuente de verdad para el login.
  try {
    await auth.updateUser(uid, { displayName: name });
  } catch (errorAuth) {
    console.warn(
      `Aviso Auth: no se pudo actualizar displayName (${errorAuth.message}).`
    );
  }

  return serializarPerfil({ ...usuario, name, updatedAt: ahora });
}

/**
 * Cambia la contraseña del usuario autenticado.
 *
 * Seguridad:
 *  - Exige la contraseña actual aunque la petición ya tenga JWT.
 *  - Valida longitud y que la nueva contraseña sea diferente.
 *  - Guarda el nuevo hash con bcrypt en Firestore.
 *  - Intenta actualizar Firebase Auth; si falla, el login por Firestore sigue
 *    funcionando con el nuevo hash.
 *
 * @param {string} uid
 * @param {string} currentPassword
 * @param {string} newPassword
 * @returns {Promise<{changedAt:string|null}>}
 */
async function cambiarPassword(uid, currentPassword, newPassword) {
  if (!uid) {
    throw new ApiError(
      401,
      'Token no proporcionado. Inicia sesión nuevamente.',
      'UNAUTHORIZED'
    );
  }

  if (typeof currentPassword !== 'string' || !currentPassword) {
    throw new ApiError(
      400,
      'La contraseña actual es obligatoria.',
      'VALIDATION_ERROR'
    );
  }

  if (typeof newPassword !== 'string' || newPassword.length < MIN_PASSWORD) {
    throw new ApiError(
      400,
      `La nueva contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`,
      'VALIDATION_ERROR'
    );
  }

  if (newPassword.length > MAX_PASSWORD) {
    throw new ApiError(
      400,
      `La nueva contraseña no puede superar ${MAX_PASSWORD} caracteres.`,
      'VALIDATION_ERROR'
    );
  }

  const usuario = await obtenerUsuarioInterno(uid);

  if (!usuario || !esVisible(usuario)) {
    throw new ApiError(404, 'Usuario no encontrado.', 'USER_NOT_FOUND');
  }

  if (usuario.isActivated !== true) {
    throw new ApiError(
      403,
      'La cuenta aún no está activada. Usa el flujo de activación.',
      'ACCOUNT_NOT_ACTIVATED'
    );
  }

  if (!usuario.passwordHash) {
    throw new ApiError(
      400,
      'La cuenta no tiene una contraseña inicializada.',
      'PASSWORD_NOT_SET'
    );
  }

  const actualValida = await bcrypt.compare(
    currentPassword,
    usuario.passwordHash
  );

  if (!actualValida) {
    throw new ApiError(
      400,
      'La contraseña actual no es correcta.',
      'INVALID_CURRENT_PASSWORD'
    );
  }

  const esLaMisma = await bcrypt.compare(newPassword, usuario.passwordHash);

  if (esLaMisma) {
    throw new ApiError(
      400,
      'La nueva contraseña debe ser diferente a la actual.',
      'PASSWORD_UNCHANGED'
    );
  }

  const salt = await bcrypt.genSalt(10);
  const nuevoHash = await bcrypt.hash(newPassword, salt);
  const ahora = new Date();

  // Firestore es la fuente de verdad del login, así que se actualiza primero.
  // Si Firebase Auth falla después, el usuario igual puede entrar con la nueva
  // contraseña porque auth.service compara contra este hash.
  await db.collection(COLECCION_USUARIOS).doc(uid).update({
    passwordHash: nuevoHash,
    passwordChangedAt: ahora,
    updatedAt: ahora,
  });

  try {
    await auth.updateUser(uid, { password: newPassword });
  } catch (errorAuth) {
    console.warn(
      `Aviso Auth: no se pudo actualizar la contraseña en Firebase Auth ` +
        `(${errorAuth.message}). Firestore ya quedó actualizado.`
    );
  }

  return { changedAt: aISO(ahora) };
}

module.exports = {
  obtenerPerfil,
  actualizarPerfil,
  cambiarPassword,
};
