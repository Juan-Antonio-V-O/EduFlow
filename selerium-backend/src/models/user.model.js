// src/models/user.model.js
/**
 * Modelo de usuario de Selerium.
 *
 * Centraliza las reglas que antes estaban repartidas entre auth.service,
 * perfil.service y los scripts:
 *  - Roles permitidos.
 *  - Normalización de nombre, correo y matrícula.
 *  - Longitudes de contraseña.
 *  - Campos públicos e inmutables.
 *
 * No depende de Firestore ni de Express: solo valida y transforma datos.
 * Así puede usarse desde servicios, scripts y tests sin efectos secundarios.
 */

const { ApiError } = require('../utils/api-error');
const { aISO } = require('../utils/serializar');

// Roles que pueden acceder a la plataforma.
const ROLES = Object.freeze({
  STUDENT: 'student',
  TEACHER: 'teacher',
});

const ROLES_PERMITIDOS = Object.freeze(Object.values(ROLES));

// Límites compartidos por auth, perfil y validadores HTTP.
const MAX_NOMBRE = 150;
const MAX_EMAIL = 254;
const MAX_MATRICULA = 30;
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;

// Campos que un usuario no puede cambiar desde PATCH /api/auth/me.
const CAMPOS_INMUTABLES = Object.freeze([
  'uid',
  'id',
  'email',
  'matricula',
  'role',
  'passwordHash',
  'isActivated',
]);

// Campos que se pueden devolver en un perfil público.
const CAMPOS_PUBLICOS = Object.freeze([
  'uid',
  'name',
  'email',
  'matricula',
  'role',
  'isActivated',
  'createdAt',
  'updatedAt',
]);

/**
 * Crea un error de validación homogéneo para todos los módulos.
 *
 * @param {string} mensaje
 * @returns {ApiError}
 */
function errorValidacion(mensaje) {
  return new ApiError(400, mensaje, 'VALIDATION_ERROR');
}

/**
 * Comprueba si un rol puede acceder a la plataforma.
 *
 * @param {*} role
 * @returns {boolean}
 */
function esRolPermitido(role) {
  return ROLES_PERMITIDOS.includes(role);
}

/**
 * Valida y normaliza el nombre visible.
 *
 * @param {*} valor
 * @returns {string}
 */
function normalizarNombre(valor) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw errorValidacion('El campo "name" es obligatorio.');
  }

  const nombre = valor.trim().replace(/\s+/g, ' ');

  if (nombre.length > MAX_NOMBRE) {
    throw errorValidacion(
      `El campo "name" no puede superar ${MAX_NOMBRE} caracteres.`
    );
  }

  return nombre;
}

/**
 * Valida y normaliza el correo electrónico.
 *
 * @param {*} valor
 * @returns {string}
 */
function normalizarEmail(valor) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw errorValidacion('El campo "email" es obligatorio.');
  }

  const email = valor.trim().toLowerCase();

  if (email.length > MAX_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw errorValidacion('El correo electrónico no es válido.');
  }

  return email;
}

/**
 * Valida y normaliza la matrícula.
 * Se mantiene la regla histórica: debe iniciar con A (alumno) o P (profesor).
 *
 * @param {*} valor
 * @returns {string}
 */
function normalizarMatricula(valor) {
  if (typeof valor !== 'string' || !valor.trim()) {
    throw errorValidacion('El campo "matricula" es obligatorio.');
  }

  const matricula = valor.trim().toUpperCase();

  if (matricula.length > MAX_MATRICULA) {
    throw errorValidacion(
      `El campo "matricula" no puede superar ${MAX_MATRICULA} caracteres.`
    );
  }

  if (!matricula.startsWith('A') && !matricula.startsWith('P')) {
    throw errorValidacion(
      'Matrícula inválida. Debe iniciar con A (Alumno) o P (Profesor).'
    );
  }

  return matricula;
}

/**
 * Valida que el rol sea uno de los permitidos.
 *
 * @param {*} valor
 * @returns {'student'|'teacher'}
 */
function validarRol(valor) {
  if (!esRolPermitido(valor)) {
    throw errorValidacion(`El rol '${valor}' no está permitido.`);
  }
  return valor;
}

/**
 * Valida la longitud de una contraseña.
 *
 * @param {*} valor
 * @param {string} [campo='password']
 * @returns {string}
 */
function validarPassword(valor, campo = 'password') {
  if (typeof valor !== 'string' || valor.length < MIN_PASSWORD) {
    throw errorValidacion(
      `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`
    );
  }

  if (valor.length > MAX_PASSWORD) {
    throw errorValidacion(
      `El campo "${campo}" no puede superar ${MAX_PASSWORD} caracteres.`
    );
  }

  return valor;
}

/**
 * Valida y normaliza los datos mínimos de un registro.
 *
 * @param {{name:*,email:*,matricula:*,role:*,password:*}} datos
 * @returns {{name:string,email:string,matricula:string,role:string}}
 */
function normalizarUsuarioRegistro(datos = {}) {
  const nombre = normalizarNombre(datos.name);
  const email = normalizarEmail(datos.email);
  const matricula = normalizarMatricula(datos.matricula);
  const role = validarRol(datos.role);

  validarPassword(datos.password);

  return { name: nombre, email, matricula, role };
}

/**
 * Construye el documento que se guarda en Firestore.
 * No incluye la contraseña en claro: solo el hash ya calculado.
 *
 * @param {{name:string,email:string,matricula:string,role:string,passwordHash:string,ahora?:Date}} datos
 * @returns {Object}
 */
function construirDocumentoUsuario(datos = {}) {
  const ahora = datos.ahora instanceof Date ? datos.ahora : new Date();

  return {
    name: datos.name,
    email: datos.email,
    matricula: datos.matricula,
    role: datos.role,
    passwordHash: datos.passwordHash,
    isActivated: true,
    createdAt: ahora,
    updatedAt: ahora,
  };
}

/**
 * Convierte un documento interno en un perfil público.
 * Nunca incluye passwordHash ni otros campos internos.
 *
 * @param {Object} usuario Documento plano con id.
 * @returns {Object}
 */
function serializarUsuarioPublico(usuario = {}) {
  return {
    uid: usuario.id || usuario.uid || null,
    name: typeof usuario.name === 'string' ? usuario.name : '',
    email: typeof usuario.email === 'string' ? usuario.email : '',
    matricula: typeof usuario.matricula === 'string' ? usuario.matricula : '',
    role: typeof usuario.role === 'string' ? usuario.role : '',
    isActivated: usuario.isActivated === true,
    createdAt: aISO(usuario.createdAt),
    updatedAt: aISO(usuario.updatedAt),
  };
}

module.exports = {
  ROLES,
  ROLES_PERMITIDOS,
  MAX_NOMBRE,
  MAX_EMAIL,
  MAX_MATRICULA,
  MIN_PASSWORD,
  MAX_PASSWORD,
  CAMPOS_INMUTABLES,
  CAMPOS_PUBLICOS,
  esRolPermitido,
  normalizarNombre,
  normalizarEmail,
  normalizarMatricula,
  validarRol,
  validarPassword,
  normalizarUsuarioRegistro,
  construirDocumentoUsuario,
  serializarUsuarioPublico,
};
