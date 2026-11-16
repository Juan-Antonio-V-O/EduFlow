// src/validators/zod.js
/**
 * Punto único de importación de zod.
 *
 * Se configura el idioma español una sola vez para que los mensajes de
 * validación lleguen al frontend en el mismo idioma que el resto de la API.
 */

const { z } = require('zod');

z.config(z.locales.es());

module.exports = { z };
