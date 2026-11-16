// tests/unit/user.model.test.js
require('../setup');

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  ROLES_PERMITIDOS,
  esRolPermitido,
  normalizarNombre,
  normalizarEmail,
  normalizarMatricula,
  validarRol,
  validarPassword,
  normalizarUsuarioRegistro,
  construirDocumentoUsuario,
  serializarUsuarioPublico,
} = require('../../src/models/user.model');
const { ApiError } = require('../../src/utils/api-error');

test('roles permitidos: solo student y teacher', () => {
  assert.deepEqual(ROLES_PERMITIDOS, ['student', 'teacher']);
  assert.equal(esRolPermitido('student'), true);
  assert.equal(esRolPermitido('teacher'), true);
  assert.equal(esRolPermitido('admin'), false);
  assert.equal(esRolPermitido('Alumno'), false);
  assert.throws(() => validarRol('admin'), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 400);
    assert.equal(error.code, 'VALIDATION_ERROR');
    return true;
  });
});

test('normaliza nombre, correo y matrícula', () => {
  assert.equal(normalizarNombre('  Ana   María  '), 'Ana María');
  assert.equal(normalizarEmail('  ANA@Escuela.EDU '), 'ana@escuela.edu');
  assert.equal(normalizarMatricula(' a2024001 '), 'A2024001');
});

test('rechaza nombres vacíos y demasiado largos', () => {
  assert.throws(() => normalizarNombre('   '), /obligatorio/);
  assert.throws(() => normalizarNombre('a'.repeat(151)), /150 caracteres/);
});

test('rechaza correos inválidos', () => {
  assert.throws(() => normalizarEmail('sin-arroba'), /no es válido/);
  assert.throws(() => normalizarEmail('a@b'), /no es válido/);
  assert.throws(() => normalizarEmail(''), /obligatorio/);
});

test('la matrícula debe iniciar con A o P', () => {
  assert.throws(() => normalizarMatricula('X2024001'), /Debe iniciar con A/);
  assert.throws(() => normalizarMatricula('A'.repeat(31)), /30 caracteres/);
});

test('valida la longitud de la contraseña', () => {
  assert.equal(validarPassword('12345678'), '12345678');
  assert.throws(() => validarPassword('1234567'), /al menos 8/);
  assert.throws(() => validarPassword('x'.repeat(129)), /128 caracteres/);
});

test('normalizarUsuarioRegistro devuelve solo los campos normalizados', () => {
  const usuario = normalizarUsuarioRegistro({
    name: '  Ana   García ',
    email: ' ANA@ESCUELA.EDU ',
    matricula: ' a2024001 ',
    role: 'student',
    password: 'comodin123',
    extra: 'ignorado',
  });

  assert.deepEqual(usuario, {
    name: 'Ana García',
    email: 'ana@escuela.edu',
    matricula: 'A2024001',
    role: 'student',
  });
});

test('construirDocumentoUsuario guarda el hash y marca la cuenta activa', () => {
  const ahora = new Date('2026-11-15T12:00:00.000Z');
  const documento = construirDocumentoUsuario({
    name: 'Ana García',
    email: 'ana@escuela.edu',
    matricula: 'A2024001',
    role: 'student',
    passwordHash: '$2b$10$hash-de-prueba',
    ahora,
  });

  assert.equal(documento.passwordHash, '$2b$10$hash-de-prueba');
  assert.equal(documento.isActivated, true);
  assert.equal(documento.createdAt, ahora);
  assert.equal(documento.updatedAt, ahora);
  assert.equal('password' in documento, false);
});

test('serializarUsuarioPublico nunca expone passwordHash', () => {
  const perfil = serializarUsuarioPublico({
    id: 'uid-1',
    name: 'Ana García',
    email: 'ana@escuela.edu',
    matricula: 'A2024001',
    role: 'student',
    isActivated: true,
    passwordHash: 'secreto',
    createdAt: new Date('2026-11-15T12:00:00.000Z'),
    updatedAt: null,
  });

  assert.deepEqual(perfil, {
    uid: 'uid-1',
    name: 'Ana García',
    email: 'ana@escuela.edu',
    matricula: 'A2024001',
    role: 'student',
    isActivated: true,
    createdAt: '2026-11-15T12:00:00.000Z',
    updatedAt: null,
  });

  assert.equal('passwordHash' in perfil, false);
});
