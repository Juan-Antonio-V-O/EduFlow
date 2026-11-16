// src/app.js
/**
 * Construcción de la aplicación Express.
 *
 * Se separa de index.js para que los tests puedan importar la app y escuchar
 * en un puerto efímero sin arrancar el servidor de producción. index.js solo
 * se encarga de levantar el puerto.
 */

// 1. Cargar variables de entorno antes de importar configuración.
require('dotenv').config();

// 2. Dependencias.
const express = require('express');
const cors = require('cors');
const multer = require('multer');

// 3. Rutas modulares.
const authRutes = require('./routes/auth.routes');
const tareasRoutes = require('./routes/tareas.routes');
const entregasRoutes = require('./routes/entregas.routes');
const calificacionesRoutes = require('./routes/calificaciones.routes');
const bibliotecaRoutes = require('./routes/biblioteca.routes');
const cursosRoutes = require('./routes/cursos.routes');

// 4. Utilidades y configuración.
const { ApiError } = require('./utils/api-error');
const logger = require('./utils/logger');
const storageConfig = require('./config/storage.config');
const { verificarFirmaArchivo } = require('./middlewares/files.middlewares');

// 5. Instancia de Express.
const app = express();

// =========================================================================
// MIDDLEWARES GLOBALES
// =========================================================================
// cors() permite que clientes externos (como el index.html o una app web)
// puedan hacer peticiones HTTP a esta API sin ser bloqueados por el navegador.
//
// Por defecto solo se permiten orígenes locales (localhost/127.0.0.1 en
// cualquier puerto), lo que cubre Live Server y el frontend en desarrollo.
// Para permitir otros orígenes, define CORS_ORIGINS en el .env con una
// lista separada por comas: "https://miapp.com,https://www.miapp.com".
const origenesConfigurados = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origen) => origen.trim())
  .filter(Boolean);

const esOrigenLocal = (origen) =>
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origen);

app.use(cors({
  origin(origen, callback) {
    // Sin Origin (curl, Postman, apps móviles) o file:// (Origin: null).
    if (!origen || origen === 'null') {
      return callback(null, true);
    }

    // Si hay una lista explícita, solo esos orígenes.
    if (origenesConfigurados.length > 0) {
      return origenesConfigurados.includes(origen)
        ? callback(null, true)
        : callback(new Error(`Origen no permitido por CORS: ${origen}`));
    }

    // Sin lista explícita: solo localhost/127.0.0.1.
    return esOrigenLocal(origen)
      ? callback(null, true)
      : callback(new Error(`Origen no permitido por CORS: ${origen}`));
  },
  credentials: true,
}));

// express.json() permite que Express entienda y procese JSON en 'req.body'.
app.use(express.json());

// =========================================================================
// ARCHIVOS PROTEGIDOS (HTTP)
// =========================================================================
// El navegador nunca descarga por FTP: descarga por HTTP desde /files.
//
// Todos los archivos exigen una URL firmada (?exp=...&sig=...). La firma se
// genera en los endpoints de tareas y biblioteca, que previamente validan
// rol, propietario o inscripción. Sin firma o con la firma vencida se
// responde 403; el middleware no revela si el archivo existe.
//
// - Con STORAGE_DRIVER=local, Express sirve la carpeta local donde se
//   guardan los archivos (no requiere configuración extra).
// - Con STORAGE_DRIVER=ftp, se debe definir FILES_STATIC_PATH apuntando a
//   la carpeta del usuario FTP (por ejemplo /srv/ftp/selerium) para que
//   Express pueda leerla; en producción nginx debe validar la misma firma
//   (proxy a este middleware o secure_link) antes de servir el archivo.
if (storageConfig.driver === 'local' || process.env.FILES_STATIC_PATH) {
  app.use('/files', verificarFirmaArchivo, express.static(storageConfig.filesStaticPath, {
    index: false,      // No mostrar listados de directorios
    dotfiles: 'deny',  // No exponer archivos ocultos
    fallthrough: true, // Dejar que otras rutas respondan si no existe el archivo
    setHeaders(res) {
      // Evita que el navegador "adivine" un Content-Type distinto al de la
      // extensión (por ejemplo, ejecutar como HTML un archivo con otra firma).
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  }));
}

// =========================================================================
// RUTAS
// =========================================================================
// Ruta raíz de prueba para verificar rápidamente si el servidor está vivo.
app.get('/', (req, res) => {
  res.json({ message: 'API de Selerium en línea y funcionando correctamente' });
});

// Rutas de autenticación.
app.use('/api/auth', authRutes);

// Rutas de tareas.
app.use('/api/tareas', tareasRoutes);

// Rutas de entregas y calificaciones.
app.use('/api/entregas', entregasRoutes);
app.use('/api/calificaciones', calificacionesRoutes);

// Rutas de la biblioteca de recursos.
app.use('/api/biblioteca', bibliotecaRoutes);

// Rutas de cursos.
app.use('/api/cursos', cursosRoutes);

// =========================================================================
// MANEJO DE ERRORES DE SUBIDA
// =========================================================================
// Multer lanza sus propios errores (archivo demasiado grande, campo
// inesperado, etc.). Aquí se convierten en respuestas JSON para que el
// frontend pueda mostrar un mensaje claro en lugar de recibir HTML.
app.use((err, req, res, next) => {
  // Errores propios de Multer (límite de tamaño, campos, etc.).
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        success: false,
        message: `El archivo supera el límite de ${storageConfig.maxFileSizeMB} MB.`,
        code: err.code,
      });
    }

    return res.status(400).json({
      success: false,
      message: 'No se pudo procesar el archivo adjunto.',
      code: err.code,
    });
  }

  // Errores de fileFilter.middleware.js (MIME no permitido) y de
  // fileContent.middleware.js (contenido real que no coincide).
  if (err && (err.code === 'INVALID_FILE_TYPE' || err.code === 'INVALID_FILE_CONTENT')) {
    return res.status(400).json({
      success: false,
      message: err.message,
      code: err.code,
    });
  }

  // Origen rechazado por la política CORS.
  if (err && typeof err.message === 'string' && err.message.startsWith('Origen no permitido por CORS')) {
    return res.status(403).json({
      success: false,
      message: 'Origen no permitido. Revisa CORS_ORIGINS en el .env.',
    });
  }

  // Cualquier otro error sigue el flujo normal de Express.
  return next(err);
});

// =========================================================================
// RUTA NO ENCONTRADA
// =========================================================================
// Después de todas las rutas: cualquier petición que no coincida recibe JSON
// en lugar del HTML por defecto de Express.
app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
});

// =========================================================================
// MANEJADOR GLOBAL DE ERRORES
// =========================================================================
// Red de seguridad: si algún controlador deja escapar un error, se responde
// JSON uniforme. Los errores esperados usan ApiError; el resto es 500.
app.use((err, req, res, next) => {
  // JSON mal formado enviado por el cliente (express.json lo detecta antes
  // de llegar a la ruta). Es un error del cliente, no del servidor.
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      success: false,
      message: 'El cuerpo de la petición no es un JSON válido.',
    });
  }

  if (err instanceof ApiError) {
    return res.status(err.status).json({
      success: false,
      message: err.message,
      code: err.code,
    });
  }

  logger.error('Error no controlado:', err);

  return res.status(500).json({
    success: false,
    message: 'Error interno del servidor.',
  });
});

module.exports = app;
