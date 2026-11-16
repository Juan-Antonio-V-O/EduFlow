// src/middlewares/fileContent.middleware.js
/**
 * Valida la firma real del archivo subido.
 *
 * Debe colocarse DESPUÉS de Multer (req.file ya está en memoria) y ANTES
 * del controlador. Así ninguna ruta guarda un archivo cuyo contenido no
 * coincida con el MIME y la extensión declarados.
 */

const { validarContenidoArchivo } = require('../utils/file-signature');

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function validarContenidoSubido(req, res, next) {
  // Las peticiones JSON de biblioteca (fileUrl externa) no traen archivo.
  if (!req.file) return next();

  try {
    const resultado = validarContenidoArchivo(req.file);

    // Útil para logs y para futuras reglas de negocio; no se guarda en Firestore.
    req.file.tipoDetectado = resultado.tipo;

    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = { validarContenidoSubido };
