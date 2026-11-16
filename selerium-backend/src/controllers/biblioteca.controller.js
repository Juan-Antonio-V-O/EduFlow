// src/controllers/biblioteca.controller.js
/**
 * Controlador del módulo de biblioteca.
 *
 * La lógica de negocio vive en src/services/biblioteca.service.js. Este archivo
 * solo:
 *  - Lee los datos de la petición y el archivo de Multer.
 *  - Guarda el archivo con el adaptador de almacenamiento.
 *  - Llama al servicio y devuelve una respuesta JSON uniforme.
 *
 * El navegador siempre descarga por HTTP (/files); el controlador no sabe si
 * el archivo termina en disco local o en un servidor FTP/FTPS.
 */

const { storage, StorageError } = require('../services/storage');
const bibliotecaService = require('../services/biblioteca.service');
const { responderError } = require('../utils/responder-error');
const logger = require('../utils/logger');

/**
 * POST /api/biblioteca
 * Crea un recurso con archivo propio (multipart, campo "archivo") o con una
 * URL externa (JSON, campo "fileUrl"). Requiere rol teacher.
 */
const crearRecurso = async (req, res) => {
  let archivoGuardado = null;

  try {
    // 1. Validar metadatos y permisos ANTES de escribir en el almacenamiento.
    //    Así no se sube un archivo que luego Firestore va a rechazar.
    const preparado = await bibliotecaService.prepararCreacion(
      req.user,
      req.body,
      req.file
    );

    // 2. Si hay archivo, guardarlo en biblioteca/<courseId>.
    //    Multer ya validó el tamaño y el MIME con la lista permitida.
    if (req.file) {
      archivoGuardado = await storage.save(req.file.buffer, {
        fileName: req.file.originalname,
        mimeType: req.file.mimetype,
        folder: `biblioteca/${preparado.courseId}`,
      });
    }

    // 3. Registrar en Firestore. Si falla, se elimina el archivo recién
    //    guardado para no dejar huérfanos en el almacenamiento.
    let recurso;
    try {
      recurso = await bibliotecaService.crearRecurso(
        req.user,
        preparado,
        archivoGuardado
      );
    } catch (errorFirestore) {
      if (archivoGuardado) {
        await storage.remove(archivoGuardado.storagePath).catch((errorLimpieza) => {
          logger.error(
            'No se pudo eliminar el archivo huérfano de biblioteca:',
            errorLimpieza
          );
        });
      }
      throw errorFirestore;
    }

    return res.status(201).json({
      success: true,
      message: 'Recurso de biblioteca creado correctamente.',
      data: recurso,
    });
  } catch (error) {
    // Los fallos del almacenamiento se responden como 502 (servicio externo)
    // sin exponer credenciales ni detalles internos al frontend.
    if (error instanceof StorageError) {
      return res.status(502).json({
        success: false,
        message: 'No se pudo almacenar el archivo. Intenta de nuevo más tarde.',
        code: error.code,
      });
    }

    return responderError(res, error, 'Error al crear recurso de biblioteca:');
  }
};

/**
 * GET /api/biblioteca
 * - Profesor: recursos que él subió.
 * - Alumno: recursos de los cursos en los que está inscrito.
 *
 * Filtros opcionales por query string:
 *   courseId, type, format, search
 */
const listarRecursos = async (req, res) => {
  try {
    const recursos = await bibliotecaService.listarRecursos(req.user, req.query);

    return res.json({
      success: true,
      data: recursos,
      total: recursos.length,
    });
  } catch (error) {
    return responderError(res, error, 'Error al listar recursos de biblioteca:');
  }
};

/**
 * GET /api/biblioteca/:id
 * Detalle con control de acceso por rol, curso y propietario.
 */
const obtenerRecurso = async (req, res) => {
  try {
    const recurso = await bibliotecaService.obtenerRecurso(
      req.user,
      req.params.id
    );

    return res.json({
      success: true,
      data: recurso,
    });
  } catch (error) {
    return responderError(res, error, 'Error al obtener recurso de biblioteca:');
  }
};

/**
 * DELETE /api/biblioteca/:id
 * Borrado lógico del recurso. El archivo físico se elimina después de que
 * Firestore quedó actualizado; si el almacenamiento falla, solo se registra
 * el aviso porque el recurso ya no es visible para los usuarios.
 */
const eliminarRecurso = async (req, res) => {
  try {
    const resultado = await bibliotecaService.eliminarRecurso(
      req.user,
      req.params.id
    );

    // Solo se intenta borrar rutas creadas por este módulo. Esto evita que un
    // documento antiguo o manipulado apunte a archivos de otras áreas.
    if (
      resultado.storagePath &&
      resultado.storagePath.startsWith('biblioteca/')
    ) {
      await storage.remove(resultado.storagePath).catch((errorLimpieza) => {
        logger.error(
          'No se pudo eliminar el archivo del recurso de biblioteca:',
          errorLimpieza
        );
      });
    }

    return res.json({
      success: true,
      message: 'Recurso eliminado correctamente.',
      data: {
        id: resultado.id,
        deletedAt: resultado.deletedAt,
      },
    });
  } catch (error) {
    return responderError(res, error, 'Error al eliminar recurso de biblioteca:');
  }
};

module.exports = {
  crearRecurso,
  listarRecursos,
  obtenerRecurso,
  eliminarRecurso,
};
