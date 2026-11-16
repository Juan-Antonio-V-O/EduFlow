// src/validators/tareas.validators.js
/**
 * Esquemas de entrada de tareas, entregas y calificaciones.
 */

const { z } = require('./zod');

const MAX_TITULO = 200;
const MAX_DESCRIPCION = 5000;
const MAX_URL = 2048;
const MAX_ID = 200;
const MAX_FEEDBACK = 2000;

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

const fechaOpcional = z.preprocess(
  (valor) => (valor === '' ? null : valor),
  z
    .string()
    .refine((valor) => !Number.isNaN(new Date(valor).getTime()), {
      message: 'Debe ser una fecha válida en formato ISO 8601.',
    })
    .nullable()
    .optional()
);

const maxScoreOpcional = z.preprocess(
  (valor) => (valor === '' || valor === null ? undefined : valor),
  z.coerce.number().gt(0).lte(1000).optional()
);

const crearTareaSchema = z
  .object({
    courseId: z.string().trim().min(1).max(MAX_ID),
    title: z.string().trim().min(1).max(MAX_TITULO),
    description: z.string().trim().max(MAX_DESCRIPCION).nullable().optional(),
    dueDate: fechaOpcional,
    maxScore: maxScoreOpcional,
    attachmentUrl: urlOpcional,
  })
  .passthrough();

// courseId se acepta para que el servicio pueda rechazar un cambio de curso
// con su código COURSE_IMMUTABLE en lugar de un error genérico de zod.
const actualizarTareaSchema = crearTareaSchema.partial();

const entregarTareaSchema = z
  .object({
    tareaId: z.string().trim().min(1).max(MAX_ID),
  })
  .passthrough();

const calificarEntregaSchema = z
  .object({
    grade: z.coerce.number().min(0).max(1000),
    feedback: z.string().max(MAX_FEEDBACK).nullable().optional(),
  })
  .passthrough();

module.exports = {
  crearTareaSchema,
  actualizarTareaSchema,
  entregarTareaSchema,
  calificarEntregaSchema,
};
