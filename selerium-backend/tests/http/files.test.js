// tests/http/files.test.js
require('../setup');

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const { storageDir } = require('../setup');
const { iniciarServidor, pedir } = require('../helpers/http');
const { firmarRuta } = require('../../src/services/storage/url-firmada');

const RUTA = 'biblioteca/guia.txt';
const CONTENIDO = 'Contenido protegido de prueba.\n';

let servidor;

test.before(async () => {
  const archivo = path.join(storageDir, ...RUTA.split('/'));
  fs.mkdirSync(path.dirname(archivo), { recursive: true });
  fs.writeFileSync(archivo, CONTENIDO, 'utf8');

  servidor = await iniciarServidor();
});

test.after(async () => {
  await servidor.cerrar();
});

function urlFirmada(ruta = RUTA, expiraEn) {
  const { exp, sig } = firmarRuta(ruta, { expiraEn });
  return `/files/${ruta}?exp=${exp}&sig=${encodeURIComponent(sig)}`;
}

test('/files exige una firma válida', async () => {
  const sinFirma = await pedir(servidor.baseUrl, `/files/${RUTA}`);
  assert.equal(sinFirma.status, 403);
  assert.equal(sinFirma.body.code, 'FILE_URL_INVALID');

  const firmaFalsa = await pedir(
    servidor.baseUrl,
    `/files/${RUTA}?exp=9999999999&sig=firma-falsa`
  );
  assert.equal(firmaFalsa.status, 403);
  assert.equal(firmaFalsa.body.code, 'FILE_URL_INVALID');
});

test('/files sirve un archivo con firma vigente', async () => {
  const respuesta = await pedir(servidor.baseUrl, urlFirmada());

  assert.equal(respuesta.status, 200);
  assert.equal(respuesta.body, CONTENIDO);
  assert.match(respuesta.headers.get('cache-control'), /^private, max-age=\d+$/);
  assert.equal(respuesta.headers.get('x-content-type-options'), 'nosniff');
});

test('/files rechaza una firma aplicada a otra ruta', async () => {
  const { exp, sig } = firmarRuta(RUTA);
  const respuesta = await pedir(
    servidor.baseUrl,
    `/files/biblioteca/otro.txt?exp=${exp}&sig=${encodeURIComponent(sig)}`
  );

  assert.equal(respuesta.status, 403);
  assert.equal(respuesta.body.code, 'FILE_URL_INVALID');
});

test('/files rechaza una URL expirada', async () => {
  const expirada = Math.floor(Date.now() / 1000) - 1;
  const respuesta = await pedir(servidor.baseUrl, urlFirmada(RUTA, expirada));

  assert.equal(respuesta.status, 403);
  assert.equal(respuesta.body.code, 'FILE_URL_INVALID');
});

test('/files devuelve 404 con firma válida si el archivo no existe', async () => {
  const respuesta = await pedir(
    servidor.baseUrl,
    urlFirmada('biblioteca/no-existe.txt')
  );

  assert.equal(respuesta.status, 404);
  assert.equal(respuesta.body.success, false);
});
