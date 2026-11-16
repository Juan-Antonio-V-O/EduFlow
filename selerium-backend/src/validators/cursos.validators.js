// src/validators/cursos.validators.js
/**
 * Esquemas de entrada del módulo de cursos e inscripciones.
 */

const { z } = require('./zod');

const MAX_NOMBRE = 150;
const MAX_DESCRIPCION = 2000;
const MAX_URL = 2048;
const MAX_ID = 200;
const MAX_MATRICULA = 30;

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

const crearCursoSchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_NOMBRE),
    description: z.string().trim().max(MAX_DESCRIPCION).nullable().optional(),
    coverUrl: urlOpcional,
  })
  .passthrough();

// En una actualización todos los campos son opcionales. El servicio exige
// que al menos uno válido llegue para no guardar cambios vacíos.
const actualizarCursoSchema = crearCursoSchema.partial();

const inscribirAlumnoSchema = z
  .object({
    studentId: z.string().trim().min(1).max(MAX_ID).optional(),
    email: z.string().trim().toLowerCase().email().max(254).optional(),
    matricula: z.string().trim().min(1).max(MAX_MATRICULA).optional(),
  })
  .passthrough()
  .refine(
    (datos) => Boolean(datos.studentId || datos.email || datos.matricula),
    {
      message: 'Debes indicar studentId, email o matricula.',
      path: ['studentId'],
    }
  );

module.exports = {
  crearCursoSchema,
  actualizarCursoSchema,
  inscribirAlumnoSchema,
};
