// tests/http/validacion.test.js
require('../setup');

const test = require('node:test');
const assert = require('node:assert/strict');

const { iniciarServidor, pedir, tokenDe } = require('../helpers/http');

let servidor;
let tokenProfesor;
let tokenAlumno;

test.before(async () => {
  servidor = await iniciarServidor();
  tokenProfesor = tokenDe({
    uid: 'profesor-validacion',
    role: 'teacher',
    name: 'Profesor de prueba',
  });
  tokenAlumno = tokenDe({
    uid: 'alumno-validacion',
    role: 'student',
    name: 'Alumno de prueba',
  });
});

test.after(async () => {
  await servidor.cerrar();
});

test('crear curso exige nombre y URL http(s) válida', async () => {
  const sinNombre = await pedir(servidor.baseUrl, '/api/cursos', {
    method: 'POST',
    token: tokenProfesor,
    body: { description: 'Sin nombre' },
  });

  assert.equal(sinNombre.status, 400);
  assert.equal(sinNombre.body.code, 'VALIDATION_ERROR');
  assert.ok(sinNombre.body.details.some((d) => d.field === 'name'));

  const urlInvalida = await pedir(servidor.baseUrl, '/api/cursos', {
    method: 'POST',
    token: tokenProfesor,
    body: { name: 'Curso', coverUrl: 'ftp://servidor/portada.png' },
  });

  assert.equal(urlInvalida.status, 400);
  assert.ok(urlInvalida.body.details.some((d) => d.field === 'coverUrl'));
});

test('inscribir alumnos exige al menos un identificador', async () => {
  const respuesta = await pedir(
    servidor.baseUrl,
    '/api/cursos/curso-1/alumnos',
    {
      method: 'POST',
      token: tokenProfesor,
      body: {},
    }
  );

  assert.equal(respuesta.status, 400);
  assert.equal(respuesta.body.code, 'VALIDATION_ERROR');
  assert.ok(respuesta.body.details.some((d) => d.field === 'studentId'));
});

test('crear tarea valida campos obligatorios y fechas', async () => {
  const sinCurso = await pedir(servidor.baseUrl, '/api/tareas', {
    method: 'POST',
    token: tokenProfesor,
    body: { title: 'Tarea sin curso' },
  });

  assert.equal(sinCurso.status, 400);
  assert.ok(sinCurso.body.details.some((d) => d.field === 'courseId'));

  const fechaInvalida = await pedir(servidor.baseUrl, '/api/tareas', {
    method: 'POST',
    token: tokenProfesor,
    body: {
      courseId: 'curso-1',
      title: 'Tarea',
      dueDate: 'esto-no-es-una-fecha',
    },
  });

  assert.equal(fechaInvalida.status, 400);
  assert.ok(fechaInvalida.body.details.some((d) => d.field === 'dueDate'));

  const valida = await pedir(servidor.baseUrl, '/api/tareas', {
    method: 'POST',
    token: tokenProfesor,
    body: {
      courseId: 'curso-1',
      title: 'Tarea válida',
      description: 'Descripción',
      dueDate: '2026-12-01T23:59:00.000Z',
      maxScore: '10',
    },
  });

  // Llega al servicio, que en tests está sin Firestore.
  assert.equal(valida.status, 503);
  assert.equal(valida.body.code, 'FIRESTORE_UNAVAILABLE');
});

test('actualizar tarea rechaza tipos incorrectos', async () => {
  const respuesta = await pedir(servidor.baseUrl, '/api/tareas/tarea-1', {
    method: 'PATCH',
    token: tokenProfesor,
    body: { title: 123, maxScore: -5 },
  });

  assert.equal(respuesta.status, 400);
  assert.ok(respuesta.body.details.some((d) => d.field === 'title'));
  assert.ok(respuesta.body.details.some((d) => d.field === 'maxScore'));
});

test('calificar entrega valida el rango de la nota', async () => {
  const respuesta = await pedir(
    servidor.baseUrl,
    '/api/entregas/entrega-1/calificar',
    {
      method: 'PATCH',
      token: tokenProfesor,
      body: { grade: 1001, feedback: 'Fuera de rango' },
    }
  );

  assert.equal(respuesta.status, 400);
  assert.ok(respuesta.body.details.some((d) => d.field === 'grade'));
});

test('biblioteca valida enlaces externos y campos obligatorios', async () => {
  const sinTitulo = await pedir(servidor.baseUrl, '/api/biblioteca', {
    method: 'POST',
    token: tokenProfesor,
    body: { courseId: 'curso-1' },
  });

  assert.equal(sinTitulo.status, 400);
  assert.ok(sinTitulo.body.details.some((d) => d.field === 'title'));

  const enlacePeligroso = await pedir(servidor.baseUrl, '/api/biblioteca', {
    method: 'POST',
    token: tokenProfesor,
    body: {
      courseId: 'curso-1',
      title: 'Recurso',
      fileUrl: 'javascript:alert(1)',
    },
  });

  assert.equal(enlacePeligroso.status, 400);
  assert.ok(enlacePeligroso.body.details.some((d) => d.field === 'fileUrl'));
});

test('una subida con contenido falso se rechaza antes de guardar', async () => {
  const formulario = new FormData();
  formulario.set('courseId', 'curso-1');
  formulario.set('title', 'Archivo falso');
  formulario.set(
    'archivo',
    new Blob(['<html><script>alert(1)</script></html>'], {
      type: 'application/pdf',
    }),
    'guia.pdf'
  );

  const respuesta = await pedir(servidor.baseUrl, '/api/biblioteca', {
    method: 'POST',
    token: tokenProfesor,
    body: formulario,
  });

  assert.equal(respuesta.status, 400);
  assert.equal(respuesta.body.code, 'INVALID_FILE_CONTENT');
});

test('el rol se comprueba antes que el cuerpo', async () => {
  const respuesta = await pedir(servidor.baseUrl, '/api/cursos', {
    method: 'POST',
    token: tokenAlumno,
    body: {},
  });

  assert.equal(respuesta.status, 403);
  assert.equal(respuesta.body.code, 'FORBIDDEN');
});
