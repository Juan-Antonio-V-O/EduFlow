// src/validators/biblioteca.validators.js
/**
 * Esquemas de entrada del módulo de biblioteca.
 *
 * El cuerpo puede venir como JSON (recurso externo con fileUrl) o como
 * multipart/form-data (archivo propio). En multipart todos los valores llegan
 * como texto, por eso size se convierte con coerce.
 */

const { z } = require('./zod');

const MAX_TITULO = 200;
const MAX_DESCRIPCION = 5000;
const MAX_URL = 2048;
const MAX_ID = 200;
const MAX_TIPO = 50;
const MAX_FORMATO = 20;
const MAX_NOMBRE_ARCHIVO = 255;

const urlHttp = z
  .url()
  .max(MAX_URL)
  .refine((valor) => /^https?:\/\//i.test(valor), {
    message: 'Debe ser una URL http o https válida.',
  });

const urlOpcional = z.preprocess(
  (valor) => (valor === '' ? null : valor),
  urlHttp.nullable().optional()
);

const crearRecursoSchema = z
  .object({
    courseId: z.string().trim().min(1).max(MAX_ID),
    title: z.string().trim().min(1).max(MAX_TITULO),
    description: z.string().trim().max(MAX_DESCRIPCION).nullable().optional(),
    type: z.string().trim().max(MAX_TIPO).nullable().optional(),
    fileUrl: urlOpcional,
    coverUrl: urlOpcional,
    fileName: z
      .string()
      .trim()
      .max(MAX_NOMBRE_ARCHIVO)
      .nullable()
      .optional(),
    mimeType: z.string().trim().max(200).nullable().optional(),
    size: z.preprocess(
      (valor) => (valor === '' || valor === null ? null : valor),
      z.coerce.number().int().min(0).nullable().optional()
    ),
    format: z
      .string()
      .trim()
      .regex(/^[a-z0-9._-]{1,20}$/i, {
        message:
          'El formato solo admite letras, números, puntos, guiones y guiones bajos.',
      })
      .max(MAX_FORMATO)
      .nullable()
      .optional(),
  })
  .passthrough();

module.exports = {
  crearRecursoSchema,
};
