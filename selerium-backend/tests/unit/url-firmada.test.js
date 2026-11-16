// tests/unit/url-firmada.test.js
require('../setup');

const test = require('node:test');
const assert = require('node:assert/strict');

const {
  firmarRuta,
  verificarFirma,
  construirUrlFirmada,
  urlDeArchivo,
} = require('../../src/services/storage/url-firmada');

test('firma y verifica una ruta vigente', () => {
  const { storagePath, exp, sig } = firmarRuta('tareas/abc/Guía de estudio.pdf');

  assert.equal(storagePath, 'tareas/abc/Guía de estudio.pdf');
  assert.equal(typeof exp, 'number');
  assert.equal(verificarFirma(storagePath, exp, sig), true);
});

test('rechaza la firma si cambia la ruta, la expiración o la firma', () => {
  const { exp, sig } = firmarRuta('biblioteca/curso/recurso.pdf');

  assert.equal(verificarFirma('biblioteca/curso/otro.pdf', exp, sig), false);
  assert.equal(verificarFirma('biblioteca/curso/recurso.pdf', exp + 1, sig), false);
  assert.equal(verificarFirma('biblioteca/curso/recurso.pdf', exp, `${sig}x`), false);
});

test('rechaza enlaces expirados', () => {
  const expirado = Math.floor(Date.now() / 1000) - 10;
  const { exp, sig } = firmarRuta('tareas/vieja.pdf', { expiraEn: expirado });

  assert.equal(verificarFirma('tareas/vieja.pdf', exp, sig), false);
});

test('rechaza rutas peligrosas o inválidas', () => {
  assert.throws(() => firmarRuta('../ fuera.txt'), /inválida/);
  assert.throws(() => firmarRuta('carpeta//archivo.txt'), /inválida/);
  assert.throws(() => firmarRuta(''), /inválida/);
  assert.throws(() => firmarRuta('carpeta/../archivo.txt'), /inválida/);
  assert.equal(verificarFirma('../fuera.txt', 9999999999, 'firma'), false);
});

test('construye una URL HTTP con la ruta codificada por segmentos', () => {
  const url = new URL(construirUrlFirmada('biblioteca/Guía de estudio.pdf'));
  const ruta = decodeURIComponent(url.pathname);

  assert.equal(url.origin, 'http://127.0.0.1:3000');
  assert.equal(ruta, '/files/biblioteca/Guía de estudio.pdf');
  assert.match(url.searchParams.get('exp'), /^\d+$/);
  assert.match(url.searchParams.get('sig'), /^[A-Za-z0-9_-]+$/);
  assert.equal(
    verificarFirma(
      'biblioteca/Guía de estudio.pdf',
      url.searchParams.get('exp'),
      url.searchParams.get('sig')
    ),
    true
  );
});

test('urlDeArchivo conserva enlaces externos y firma archivos internos', () => {
  assert.equal(
    urlDeArchivo({ fileUrl: 'https://www.youtube.com/watch?v=abc' }),
    'https://www.youtube.com/watch?v=abc'
  );

  const url = urlDeArchivo({ storagePath: 'tareas/1/entrega.pdf' });
  assert.match(url, /\/files\/tareas\/1\/entrega\.pdf\?exp=\d+&sig=/);
});
