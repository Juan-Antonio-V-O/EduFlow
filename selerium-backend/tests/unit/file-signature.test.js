// tests/unit/file-signature.test.js
require('../setup');

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  detectarTipo,
  validarContenidoArchivo,
} = require('../../src/utils/file-signature');

function validar(buffer, mimetype, originalname) {
  return validarContenidoArchivo({ buffer, mimetype, originalname });
}

test('acepta un PDF real con extensión .pdf', () => {
  const buffer = Buffer.from('%PDF-1.7\n% prueba\n', 'utf8');

  assert.equal(detectarTipo(buffer), 'pdf');
  assert.deepEqual(validar(buffer, 'application/pdf', 'guia.pdf'), {
    tipo: 'pdf',
    mimetype: 'application/pdf',
    extension: '.pdf',
  });
});

test('acepta un PNG real y detecta su firma', () => {
  const buffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  ]);

  assert.equal(detectarTipo(buffer), 'png');
  assert.equal(validar(buffer, 'image/png', 'foto.png').tipo, 'png');
});

test('acepta texto plano con MIME text/plain', () => {
  const buffer = Buffer.from('Hola, este es un apunte.\n', 'utf8');

  assert.equal(detectarTipo(buffer), 'txt');
  assert.equal(validar(buffer, 'text/plain', 'apunte.txt').tipo, 'txt');
});

test('rechaza un PDF que declara una extensión distinta', () => {
  const buffer = Buffer.from('%PDF-1.7\n', 'utf8');

  assert.throws(
    () => validar(buffer, 'application/pdf', 'guia.html'),
    (error) => {
      assert.equal(error.code, 'INVALID_FILE_CONTENT');
      assert.equal(error.status, 400);
      assert.match(error.message, /extensión/i);
      return true;
    }
  );
});

test('rechaza contenido que no coincide con el MIME declarado', () => {
  const buffer = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');

  assert.throws(
    () => validar(buffer, 'application/pdf', 'guia.pdf'),
    /no coincide con el tipo declarado/
  );
});

test('rechaza archivos vacíos y MIME no permitido', () => {
  assert.throws(
    () => validar(Buffer.alloc(0), 'application/pdf', 'vacio.pdf'),
    /vacío/
  );
  assert.throws(
    () => validar(Buffer.from('#!/bin/sh\necho hola\n'), 'text/x-shellscript', 'script.sh'),
    /no permitido/
  );
});

test('detectarTipo devuelve null para contenido desconocido', () => {
  assert.equal(detectarTipo(Buffer.from([0x00, 0x01, 0x02, 0x03])), null);
});
