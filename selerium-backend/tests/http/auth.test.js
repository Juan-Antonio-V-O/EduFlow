// tests/http/auth.test.js
require('../setup');

const test = require('node:test');
const assert = require('node:assert/strict');

const { iniciarServidor, pedir, tokenDe } = require('../helpers/http');

let servidor;

test.before(async () => {
  servidor = await iniciarServidor();
});

test.after(async () => {
  await servidor.cerrar();
});

test('GET / responde que la API está en línea', async () => {
  const respuesta = await pedir(servidor.baseUrl, '/');

  assert.equal(respuesta.status, 200);
  assert.match(respuesta.body.message, /en línea/);
});

test('register rechaza un cuerpo incompleto con detalle por campo', async () => {
  const respuesta = await pedir(servidor.baseUrl, '/api/auth/register', {
    method: 'POST',
    body: { name: 'Ana' },
  });

  assert.equal(respuesta.status, 400);
  assert.equal(respuesta.body.code, 'VALIDATION_ERROR');
  assert.ok(Array.isArray(respuesta.body.details));
  assert.ok(respuesta.body.details.some((detalle) => detalle.field === 'email'));
  assert.ok(respuesta.body.details.some((detalle) => detalle.field === 'password'));
});

test('register rechaza roles fuera de la lista blanca', async () => {
  const respuesta = await pedir(servidor.baseUrl, '/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Intruso',
      email: 'intruso@escuela.edu',
      matricula: 'A9999999',
      role: 'admin',
      password: 'password123',
    },
  });

  assert.equal(respuesta.status, 400);
  assert.equal(respuesta.body.code, 'VALIDATION_ERROR');
});

test('register rechaza un correo ya registrado con 409', async () => {
  const respuesta = await pedir(servidor.baseUrl, '/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Otro Carlos',
      email: 'alumno2@escuela.edu',
      matricula: 'A8888888',
      role: 'student',
      password: 'password123',
    },
  });

  assert.equal(respuesta.status, 409);
  assert.equal(respuesta.body.success, false);
  assert.equal(respuesta.body.code, 'USER_ALREADY_REGISTERED');
});

test('registro y login devuelven un token utilizable', async () => {
  const correo = `nuevo-${Date.now()}@escuela.edu`;

  const registro = await pedir(servidor.baseUrl, '/api/auth/register', {
    method: 'POST',
    body: {
      name: '  Alumno   Nuevo ',
      email: ` ${correo.toUpperCase()} `,
      matricula: ' a7777777 ',
      role: 'student',
      password: 'password123',
    },
  });

  assert.equal(registro.status, 201);
  assert.equal(registro.body.status, 'SUCCESS');
  assert.equal(registro.body.user.email, correo);
  assert.equal(registro.body.user.matricula, 'A7777777');
  assert.equal(registro.body.user.name, 'Alumno Nuevo');

  const login = await pedir(servidor.baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { identifier: correo, password: 'password123' },
  });

  assert.equal(login.status, 200);
  assert.equal(login.body.requiresActivation, false);
  assert.equal(login.body.tokenType, 'Bearer');
  assert.equal(typeof login.body.token, 'string');
  assert.ok(login.body.token.split('.').length === 3);

  const perfil = await pedir(servidor.baseUrl, '/api/auth/me', {
    token: login.body.token,
  });

  // El perfil necesita Firestore; el token es válido si llega al servicio.
  assert.equal(perfil.status, 503);
  assert.equal(perfil.body.code, 'FIRESTORE_UNAVAILABLE');
});

test('login rechaza contraseña incorrecta', async () => {
  const respuesta = await pedir(servidor.baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { identifier: 'alumno2@escuela.edu', password: 'incorrecta' },
  });

  assert.equal(respuesta.status, 401);
  assert.equal(respuesta.body.success, false);
  assert.equal(respuesta.body.code, 'INVALID_CREDENTIALS');
  assert.match(respuesta.body.message, /Contraseña incorrecta/);
});

test('login de una cuenta sin activar pide activación', async () => {
  const respuesta = await pedir(servidor.baseUrl, '/api/auth/login', {
    method: 'POST',
    body: {
      identifier: 'alumno@escuela.edu',
      password: 'comodin123',
    },
  });

  assert.equal(respuesta.status, 200);
  assert.equal(respuesta.body.requiresActivation, true);
  assert.equal(respuesta.body.data.status, 'REQUIERES_ACTIVACION');
});

test('activación cambia la contraseña y permite iniciar sesión', async () => {
  const activacion = await pedir(servidor.baseUrl, '/api/auth/activate', {
    method: 'POST',
    body: {
      userId: 'mock-uid-001',
      newPassword: 'nuevaClave123',
    },
  });

  assert.equal(activacion.status, 200);
  assert.equal(activacion.body.status, 'ACTIVATED');

  const login = await pedir(servidor.baseUrl, '/api/auth/login', {
    method: 'POST',
    body: { identifier: 'A2024001', password: 'nuevaClave123' },
  });

  assert.equal(login.status, 200);
  assert.equal(login.body.requiresActivation, false);
});

test('las rutas protegidas distinguen sin token, token inválido y rol incorrecto', async () => {
  const sinToken = await pedir(servidor.baseUrl, '/api/cursos');
  assert.equal(sinToken.status, 401);
  assert.equal(sinToken.body.code, 'UNAUTHORIZED');

  const tokenInvalido = await pedir(servidor.baseUrl, '/api/cursos', {
    token: 'esto.no.es.un.jwt',
  });
  assert.equal(tokenInvalido.status, 401);
  assert.equal(tokenInvalido.body.code, 'UNAUTHORIZED');

  const tokenAlumno = tokenDe({ uid: 'alumno-1', role: 'student' });
  const rolIncorrecto = await pedir(servidor.baseUrl, '/api/cursos', {
    method: 'POST',
    token: tokenAlumno,
    body: { name: 'Curso prohibido' },
  });
  assert.equal(rolIncorrecto.status, 403);
  assert.equal(rolIncorrecto.body.code, 'FORBIDDEN');

  const tokenProfesor = tokenDe({ uid: 'profesor-1', role: 'teacher' });
  const tokenValido = await pedir(servidor.baseUrl, '/api/cursos', {
    method: 'POST',
    token: tokenProfesor,
    body: { name: 'Curso de prueba' },
  });
  assert.equal(tokenValido.status, 503);
  assert.equal(tokenValido.body.code, 'FIRESTORE_UNAVAILABLE');
});

test('una ruta inexistente devuelve JSON 404', async () => {
  const respuesta = await pedir(servidor.baseUrl, '/api/no-existe');

  assert.equal(respuesta.status, 404);
  assert.equal(respuesta.body.success, false);
});

test('un JSON mal formado devuelve 400', async () => {
  const respuesta = await fetch(`${servidor.baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{"identifier": "alumno2@escuela.edu",',
  });
  const body = await respuesta.json();

  assert.equal(respuesta.status, 400);
  assert.match(body.message, /JSON válido/);
});
