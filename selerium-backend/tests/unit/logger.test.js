// tests/unit/logger.test.js
require('../setup');

const test = require('node:test');
const assert = require('node:assert/strict');

const logger = require('../../src/utils/logger');

function capturarConsola() {
  const originales = {
    log: console.log,
    error: console.error,
  };
  const lineas = [];

  console.log = (...partes) => lineas.push(partes.join(' '));
  console.error = (...partes) => lineas.push(partes.join(' '));

  return {
    lineas,
    restaurar() {
      console.log = originales.log;
      console.error = originales.error;
    },
  };
}

test('respeta LOG_LEVEL y escribe errores con timestamp', () => {
  const consola = capturarConsola();
  const nivelOriginal = process.env.LOG_LEVEL;
  const formatoOriginal = process.env.LOG_FORMAT;

  try {
    process.env.LOG_LEVEL = 'info';
    process.env.LOG_FORMAT = 'text';

    logger.debug('mensaje oculto');
    logger.info('mensaje visible', { modulo: 'test' });
    logger.error('fallo controlado', new Error('boom'));

    assert.equal(consola.lineas.length, 2);
    assert.match(consola.lineas[0], /INFO mensaje visible/);
    assert.match(consola.lineas[0], /"modulo":"test"/);
    assert.match(consola.lineas[1], /ERROR fallo controlado/);
    assert.match(consola.lineas[1], /"message":"boom"/);
  } finally {
    process.env.LOG_LEVEL = nivelOriginal;
    process.env.LOG_FORMAT = formatoOriginal;
    consola.restaurar();
  }
});

test('con LOG_LEVEL=error silencia info y warn', () => {
  const consola = capturarConsola();
  const nivelOriginal = process.env.LOG_LEVEL;

  try {
    process.env.LOG_LEVEL = 'error';

    logger.info('no debe salir');
    logger.warn('tampoco');
    logger.error('solo este');

    assert.equal(consola.lineas.length, 1);
    assert.match(consola.lineas[0], /solo este/);
  } finally {
    process.env.LOG_LEVEL = nivelOriginal;
    consola.restaurar();
  }
});

test('LOG_FORMAT=json produce una línea JSON válida', () => {
  const consola = capturarConsola();
  const nivelOriginal = process.env.LOG_LEVEL;
  const formatoOriginal = process.env.LOG_FORMAT;

  try {
    process.env.LOG_LEVEL = 'debug';
    process.env.LOG_FORMAT = 'json';

    logger.info('evento', { usuario: 'uid-1' });

    assert.equal(consola.lineas.length, 1);
    const entrada = JSON.parse(consola.lineas[0]);
    assert.equal(entrada.level, 'info');
    assert.equal(entrada.message, 'evento');
    assert.equal(entrada.meta.usuario, 'uid-1');
    assert.match(entrada.timestamp, /^\d{4}-\d{2}-\d{2}T/);
  } finally {
    process.env.LOG_LEVEL = nivelOriginal;
    process.env.LOG_FORMAT = formatoOriginal;
    consola.restaurar();
  }
});
