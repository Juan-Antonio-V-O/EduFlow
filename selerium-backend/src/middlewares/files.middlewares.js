// src/middlewares/files.middlewares.js
/**
 * Middleware de protección para la ruta /files.
 *
 * Solo permite descargas con una URL firmada y vigente. La firma se genera
 * en los endpoints de tareas y biblioteca, que ya validaron que el usuario
 * puede ver el recurso. Así el navegador puede abrir el enlace directamente
 * sin enviar el JWT.
 */

const { verificarFirma } = require('../services/storage/url-firmada');

/**
 * Valida ?exp=...&sig=... contra la ruta solicitada.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function verificarFirmaArchivo(req, res, next) {
  let ruta;

  try {
    // req.path viene percent-encoded; la firma se calcula sobre la ruta real.
    ruta = decodeURIComponent(req.path || '');
  } catch (error) {
    ruta = null;
  }

  const exp = typeof req.query.exp === 'string' ? req.query.exp : '';
  const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

  if (!ruta || !exp || !sig || !verificarFirma(ruta, exp, sig)) {
    return res.status(403).json({
      success: false,
      message:
        'El enlace de descarga no es válido o expiró. Vuelve a abrir el recurso desde la aplicación.',
      code: 'FILE_URL_INVALID',
    });
  }

  // La URL caduca: se permite cachear el archivo solo mientras siga vigente.
  const restantes = Math.max(1, Number.parseInt(exp, 10) - Math.floor(Date.now() / 1000));
  res.setHeader('Cache-Control', `private, max-age=${restantes}`);

  return next();
}

module.exports = { verificarFirmaArchivo };
