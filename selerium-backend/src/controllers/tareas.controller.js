// src/controllers/tareas.controller.js
/**
 * Controlador del módulo de tareas.
 *
 * La lógica de negocio vive en src/services/tareas.service.js y
 * src/services/entregas.service.js. Este archivo solo:
 *  - Lee los datos de la petición.
 *  - Llama al servicio correspondiente.
 *  - Devuelve una respuesta JSON uniforme.
 *
 * La subida de archivos se delega al adaptador de almacenamiento
 * (src/services/storage), por lo que este controlador no sabe si el archivo
 * termina en disco local, FTP/FTPS o S3.
 */

const { db } = require('../config/firebase');
const { storage, StorageError } = require('../services/storage');
const authConfig = require('../config/auth.config');
const tareasService = require('../services/tareas.service');
const entregasService = require('../services/entregas.service');
const { responderError } = require('../utils/responder-error');

// ============================================================
// CRUD DE TAREAS
// ============================================================

/**
 * POST /api/tareas
 * Crea una tarea. Requiere rol teacher (lo valida la ruta y el servicio).
 */
const crearTarea = async (req, res) => {
  try {
    const tarea = await tareasService.crearTarea(req.user, req.body);

    return res.status(201).json({
      success: true,
      message: 'Tarea creada correctamente.',
      data: tarea,
    });
  } catch (error) {
    return responderError(res, error, 'Error al crear tarea:');
  }
};

/**
 * GET /api/tareas
 * - Profesor: tareas que él creó.
 * - Alumno: tareas de los cursos en los que está inscrito, con el estado
 *   de su entrega (pending, overdue, submitted, late, graded).
 */
const listarTareas = async (req, res) => {
  try {
    const tareas = await tareasService.listarTareas(req.user);

    // El profesor solo necesita el listado de sus tareas.
    if (req.user.role !== 'student') {
      return res.json({
        success: true,
        data: tareas,
        total: tareas.length,
      });
    }

    // El alumno recibe además el estado de su entrega por tarea.
    const entregas = await entregasService.listarEntregasAlumno(req.user.uid);

    // Si hubiera documentos duplicados antiguos, se conserva la entrega más reciente.
    const porTarea = new Map();
    entregas.forEach((entrega) => {
      if (!porTarea.has(entrega.assignmentId)) {
        porTarea.set(entrega.assignmentId, entrega);
      }
    });

    const ahora = Date.now();

    const data = tareas.map((tarea) => {
      const entrega = porTarea.get(tarea.id) || null;

      let submissionStatus = 'pending';
      if (entrega) {
        submissionStatus = entrega.grade !== null
          ? 'graded'
          : entrega.isLate
            ? 'late'
            : 'submitted';
      } else if (tarea.dueDate && new Date(tarea.dueDate).getTime() < ahora) {
        submissionStatus = 'overdue';
      }

      return {
        ...tarea,
        hasSubmitted: Boolean(entrega),
        submissionStatus,
        submissionId: entrega ? entrega.id : null,
        submissionFileName: entrega ? entrega.fileName : null,
        grade: entrega ? entrega.grade : null,
        submittedAt: entrega ? entrega.submittedAt : null,
        isLate: entrega ? entrega.isLate : false,
      };
    });

    return res.json({
      success: true,
      data,
      total: data.length,
    });
  } catch (error) {
    return responderError(res, error, 'Error al listar tareas:');
  }
};

/**
 * GET /api/tareas/:id
 * Detalle de una tarea. El alumno recibe también su propia entrega.
 */
const obtenerTarea = async (req, res) => {
  try {
    const tarea = await tareasService.obtenerTarea(req.user, req.params.id);

    let miEntrega = null;
    if (req.user.role === 'student') {
      miEntrega = await entregasService.obtenerMiEntrega(tarea.id, req.user.uid);
    }

    return res.json({
      success: true,
      data: {
        ...tarea,
        miEntrega,
      },
    });
  } catch (error) {
    return responderError(res, error, 'Error al obtener tarea:');
  }
};

/**
 * PATCH /api/tareas/:id
 * Actualiza título, descripción, fecha límite, calificación máxima o adjunto.
 */
const actualizarTarea = async (req, res) => {
  try {
    const tarea = await tareasService.actualizarTarea(req.user, req.params.id, req.body);

    return res.json({
      success: true,
      message: 'Tarea actualizada correctamente.',
      data: tarea,
    });
  } catch (error) {
    return responderError(res, error, 'Error al actualizar tarea:');
  }
};

/**
 * DELETE /api/tareas/:id
 * Borrado lógico. Las entregas se conservan para no perder el historial.
 */
const eliminarTarea = async (req, res) => {
  try {
    const resultado = await tareasService.eliminarTarea(req.user, req.params.id);

    return res.json({
      success: true,
      message: 'Tarea eliminada correctamente.',
      data: resultado,
    });
  } catch (error) {
    return responderError(res, error, 'Error al eliminar tarea:');
  }
};

// ============================================================
// ENTREGA DE ARCHIVOS
// ============================================================

/**
 * POST /api/tareas/entregar
 * Sube (o reemplaza) la entrega de un alumno para una tarea.
 *
 * Seguridad:
 *  - Con token, el alumno SIEMPRE se toma de req.user.uid.
 *  - Sin token, solo se acepta alumnoId del body si ALLOW_LEGACY_UPLOAD=true.
 *  - Se valida que la tarea exista y que el alumno esté inscrito en su curso.
 */
const entregarTarea = async (req, res) => {
  try {
    const { tareaId } = req.body;
    const archivo = req.file;

    // 1. Multer ya validó el tipo MIME con fileFilter.middleware.
    if (!archivo) {
      return res.status(400).json({
        success: false,
        message: 'No se ha adjuntado ningún archivo o el formato no es válido.',
      });
    }

    // 2. Identidad del alumno.
    let alumnoId = req.user ? req.user.uid : null;

    if (!alumnoId && authConfig.allowLegacyUpload) {
      alumnoId = req.body.alumnoId;
    }

    if (!tareaId || !alumnoId) {
      return res.status(400).json({
        success: false,
        message: 'Faltan datos obligatorios (tareaId o identidad del alumno).',
      });
    }

    // 3. Modo simulación: si Firebase está desactivado no se sube nada.
    if (!db) {
      return res.status(200).json({
        success: true,
        message: '[MOCK MODE] Tarea entregada exitosamente.',
        data: {
          tareaId,
          alumnoId,
          fileName: archivo.originalname,
          fileSize: archivo.size,
          fileUrl: 'https://storage.googleapis.com/mock-bucket/ejemplo-tarea.pdf',
        },
      });
    }

    // 4. Validar que la tarea exista y que el alumno esté inscrito.
    const tarea = await tareasService.obtenerTareaParaEntrega(tareaId);
    await tareasService.verificarInscripcionAlumno(alumnoId, tarea.courseId);

    // 5. Guardar el archivo en el driver configurado.
    //    Se agrupa por tarea y alumno para mantener el almacenamiento ordenado.
    const archivoGuardado = await storage.save(archivo.buffer, {
      fileName: archivo.originalname,
      mimeType: archivo.mimetype,
      folder: `tareas/${tarea.id}/${alumnoId}`,
    });

    // 6. Registrar la entrega en Firestore. Si falla, se elimina el archivo
    //    recién subido para no dejar huérfanos.
    let resultado;
    try {
      resultado = await entregasService.registrarEntrega({
        tarea,
        alumnoId,
        archivo,
        archivoGuardado,
      });
    } catch (errorFirestore) {
      await storage.remove(archivoGuardado.storagePath).catch((errorLimpieza) => {
        console.error('No se pudo eliminar el archivo huérfano:', errorLimpieza.message);
      });
      throw errorFirestore;
    }

    // 7. En una reentrega, borrar el archivo anterior después de que
    //    Firestore quedó actualizado. Si falla, solo se registra el aviso.
    if (
      resultado.anterior &&
      resultado.anterior.storagePath &&
      resultado.anterior.storagePath !== archivoGuardado.storagePath
    ) {
      await storage.remove(resultado.anterior.storagePath).catch((errorLimpieza) => {
        console.error(
          'No se pudo eliminar el archivo de la entrega anterior:',
          errorLimpieza.message
        );
      });
    }

    return res.status(resultado.esReentrega ? 200 : 201).json({
      success: true,
      message: resultado.esReentrega
        ? 'Entrega actualizada correctamente.'
        : 'Tarea entregada y archivo almacenado correctamente.',
      data: {
        ...resultado.entrega,
        tareaId,
        alumnoId,
        esReentrega: resultado.esReentrega,
      },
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

    // responderError distingue los ApiError esperados (tarea inexistente,
    // sin inscripción, etc.) de los fallos inesperados. Solo registra los
    // segundos, para no llenar la consola con stacks de errores de negocio.
    return responderError(res, error, 'Error al procesar la entrega:');
  }
};

module.exports = {
  crearTarea,
  listarTareas,
  obtenerTarea,
  actualizarTarea,
  eliminarTarea,
  entregarTarea,
};
