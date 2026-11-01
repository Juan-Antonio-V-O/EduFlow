/**
 * Controlador para la gestión de tareas de estudiantes
 */

const { db, storage } = require('../config/firebase');

const entregarTarea = async (req, res) => {
  try {
    const { tareaId, alumnoId } = req.body;
    const archivo = req.file;

    // 1. Validar que se haya adjuntado un archivo
    if (!archivo) {
      return res.status(400).json({
        success: false,
        message: 'No se ha adjuntado ningún archivo o el formato no es válido.'
      });
    }

    // 2. Validar datos requeridos
    if (!tareaId || !alumnoId) {
      return res.status(400).json({
        success: false,
        message: 'Faltan datos obligatorios (tareaId o alumnoId).'
      });
    }

    // Si estamos en MOCK_MODE, simulamos el éxito sin llamar a Firebase
    if (!db || !storage) {
      return res.status(200).json({
        success: true,
        message: '[MOCK MODE] Tarea entregada exitosamente.',
        data: {
          tareaId,
          alumnoId,
          fileName: archivo.originalname,
          fileSize: archivo.size,
          fileUrl: 'https://storage.googleapis.com/mock-bucket/ejemplo-tarea.pdf'
        }
      });
    }

    // 3. Subir archivo a Firebase Storage
    const bucket = storage.bucket();
    const fileNameStorage = `tareas/${Date.now()}_${archivo.originalname}`;
    const fileRef = bucket.file(fileNameStorage);

    await fileRef.save(archivo.buffer, {
      metadata: {
        contentType: archivo.mimetype,
      },
      resumable: false,
    });

    // Obtener URL firmada de lectura
    const [fileUrl] = await fileRef.getSignedUrl({
      action: 'read',
      expires: '03-01-2030',
    });

    // 4. Guardar registro de la entrega en Firestore (colección "submissions")
    const entregaRef = db.collection('submissions').doc();
    await entregaRef.set({
      assignmentId: tareaId,
      studentId: alumnoId,
      fileUrl: fileUrl,
      fileName: archivo.originalname,
      submittedAt: new Date(),
      grade: null,
      feedback: ''
    });

    return res.status(200).json({
      success: true,
      message: 'Tarea entregada y subida exitosamente a Firebase.',
      data: {
        entregaId: entregaRef.id,
        tareaId,
        alumnoId,
        fileName: archivo.originalname,
        fileUrl
      }
    });

  } catch (error) {
    console.error('Error al entregar tarea:', error);
    return res.status(500).json({
      success: false,
      message: 'Error interno del servidor al procesar la entrega de tarea.',
      error: error.message
    });
  }
};

module.exports = {
  entregarTarea
};
