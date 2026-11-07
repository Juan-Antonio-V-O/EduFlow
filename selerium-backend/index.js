// index.js - Punto de entrada del servidor Selerium Backend

// 1. Cargar variables de entorno desde el archivo .env al inicio del todo
require('dotenv').config();

// 2. Importar dependencias necesarias
const express = require('express');
const cors = require('cors');
const multer = require('multer');

// 3. Importar las rutas modulares
const authRutes = require('./src/routes/auth.routes');
const tareasRoutes = require('./src/routes/tareas.routes');
const entregasRoutes = require('./src/routes/entregas.routes');
const calificacionesRoutes = require('./src/routes/calificaciones.routes');
const bibliotecaRoutes = require('./src/routes/biblioteca.routes');
const cursosRoutes = require('./src/routes/cursos.routes');

// Error de aplicación (permite responder JSON uniforme también en el
// manejador global de errores).
const { ApiError } = require('./src/utils/api-error');

// 4. Configuración del almacenamiento de archivos (local | ftp | s3)
const storageConfig = require('./src/config/storage.config');

// 5. Crear la instancia de la aplicación Express
const app = express();

// =========================================================================
// MIDDLEWARES GLOBALES
// =========================================================================
// cors() permite que clientes externos (como tu index.html o una app web)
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

// express.json() permite que Express entienda y procese JSON en 'req.body'
app.use(express.json());

// =========================================================================
// ARCHIVOS PÚBLICOS (HTTP)
// =========================================================================
// El navegador nunca descarga por FTP: descarga por HTTP desde /files.
//
// - Con STORAGE_DRIVER=local, Express sirve directamente la carpeta local
//   donde se guardan los archivos (no requiere configuración extra).
// - Con STORAGE_DRIVER=ftp, se debe definir FILES_STATIC_PATH apuntando a
//   la carpeta del usuario FTP (por ejemplo /srv/ftp/selerium) para que
//   Express pueda leerla; en producción lo normal es que nginx sirva esa
//   misma carpeta.
if (storageConfig.driver === 'local' || process.env.FILES_STATIC_PATH) {
  app.use('/files', express.static(storageConfig.filesStaticPath, {
    index: false,      // No mostrar listados de directorios
    dotfiles: 'deny',  // No exponer archivos ocultos
    fallthrough: true, // Dejar que otras rutas respondan si no existe el archivo
  }));
}

// =========================================================================
// RUTAS
// =========================================================================
// Ruta raíz de prueba para verificar rápidamente en el navegador si el servidor está vivo
app.get('/', (req, res) => {
  res.json({ message: 'API de Selerium en línea y funcionando correctamente' });
});

// conectamos todas las rutas que comiencen con /api/auth
app.use('/api/auth', authRutes);

// conectamos las rutas de tareas
app.use('/api/tareas', tareasRoutes);

// conectamos las rutas de entregas y calificaciones
app.use('/api/entregas', entregasRoutes);
app.use('/api/calificaciones', calificacionesRoutes);

// conectamos las rutas de la biblioteca de recursos
app.use('/api/biblioteca', bibliotecaRoutes);

// conectamos las rutas de cursos
app.use('/api/cursos', cursosRoutes);

// =========================================================================
// MANEJO DE ERRORES DE SUBIDA
// =========================================================================
// Multer lanza sus propios errores (archivo demasiado grande, campo
// inesperado, etc.). Aquí se convierten en respuestas JSON para que el
// frontend pueda mostrar un mensaje claro en lugar de recibir HTML.
app.use((err, req, res, next) => {
  // Errores propios de Multer (límite de tamaño, campos, etc.)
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

  // Error lanzado por fileFilter.middleware.js (tipo MIME no permitido).
  if (err && err.code === 'INVALID_FILE_TYPE') {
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

  console.error('Error no controlado:', err);

  return res.status(500).json({
    success: false,
    message: 'Error interno del servidor.',
  });
});

// =========================================================================
// LEVANTAR EL SERVIDOR
// =========================================================================
// Tomamos el puerto desde las variables de entorno (.env) o usamos 3000 por defecto
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Servidor de Selerium corriendo exitosamente en http://localhost:${PORT}`);
  console.log(`Almacenamiento de archivos: ${storageConfig.driver}`);
});
