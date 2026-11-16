// src/validators/validate.middleware.js
/**
 * Middleware de validación de cuerpos JSON y multipart.
 *
 * Los esquemas viven en src/validators/*.validators.js y usan zod. El
 * middleware conserva los campos extra (.passthrough()) para no romper
 * servicios que aceptan metadatos adicionales.
 */

/**
 * Convierte los errores de zod en una lista estable para el frontend.
 *
 * @param {Array<{path:(string|number)[], message:string}>} issues
 * @returns {Array<{field:string, message:string}>}
 */
function formatearIssues(issues = []) {
  return issues.map((issue) => ({
    field: issue.path && issue.path.length > 0 ? issue.path.join('.') : '(body)',
    message: issue.message,
  }));
}

/**
 * Valida req.body contra un esquema zod.
 *
 * @param {import('zod').ZodTypeAny} esquema
 * @returns {import('express').RequestHandler}
 */
function validarBody(esquema) {
  return (req, res, next) => {
    const resultado = esquema.safeParse(req.body || {});

    if (!resultado.success) {
      return res.status(400).json({
        success: false,
        message: 'Datos de entrada inválidos.',
        code: 'VALIDATION_ERROR',
        details: formatearIssues(resultado.error.issues),
      });
    }

    req.body = resultado.data;
    return next();
  };
}

module.exports = {
  validarBody,
  formatearIssues,
};
