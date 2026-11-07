Relaciones: [[@BK2_Antonio]], [[Modelo_Firestore]], [[Estrategia_Almacenamiento]], [[Backlog]], [[Sprint_01]].

# 📚 API de biblioteca de recursos

**Fecha:** 6 de noviembre de 2026  
**Área:** Backend  
**Estado:** 🟡 Implementado en el árbol de trabajo; pendiente de commit

## 🎯 Objetivo

Exponer la biblioteca de recursos de apoyo para que los profesores suban materiales a sus cursos y los alumnos consulten únicamente los recursos de los cursos en los que están inscritos. Reutiliza el almacenamiento local/FTP y el esquema de autenticación JWT de P1.

## 🔌 Endpoints

| Método | Ruta | Rol | Acción |
|---|---|---|---|
| `POST` | `/api/biblioteca` | `teacher` | Crear recurso con archivo (`multipart`, campo `archivo`) o con URL externa (`JSON`, `fileUrl`). |
| `GET` | `/api/biblioteca` | `student`, `teacher` | Listar recursos según el rol. Filtros: `courseId`, `type`, `format`, `search`. |
| `GET` | `/api/biblioteca/:id` | `student`, `teacher` | Ver detalle con control de acceso. |
| `DELETE` | `/api/biblioteca/:id` | `teacher` dueño | Borrado lógico del recurso. |

Todas las rutas exigen `Authorization: Bearer <token>`. `ALLOW_LEGACY_UPLOAD` no aplica a biblioteca.

## 🔐 Reglas de acceso

- El profesor solo puede subir o eliminar recursos de cursos que imparte (`courses.profesorId` o `teacherId`). Los cursos antiguos sin profesor asignado se permiten para no bloquear la migración.
- El alumno solo ve recursos de cursos donde está inscrito (`enrollments` o `courses.enrolledStudents`).
- El listado del profesor devuelve los recursos que él subió; el del alumno, los de sus cursos.
- `uploadedBy` y el nombre del profesor salen del token, nunca del body.
- Un recurso se crea con archivo **o** con URL externa, nunca con ambos. El backend responde `FILE_OR_URL_REQUIRED` o `FILE_AND_URL_EXCLUSIVE`.

## 📦 Modelo y almacenamiento

- Colección de Firestore: **`libraryResources`** (la misma que usan `scripts/crearBiblioteca.js` y `scripts/implementarBorradoLogico.js`).
- Los archivos propios se guardan en `biblioteca/<courseId>/` con el adaptador local o FTP/FTPS.
- El navegador descarga por HTTP desde `FILES_BASE_URL`; nunca usa FTP.
- Límite de 10 MB por archivo (`MAX_FILE_SIZE_MB`) y la misma lista de MIME de `fileFilter.middleware.js`.
- Borrado lógico con `isDeleted: true`; los documentos antiguos sin ese campo se consideran visibles.

## 🛠️ Cambios técnicos de esta sesión

- Nuevos `biblioteca.controller.js`, `biblioteca.routes.js` y `biblioteca.service.js`.
- Registro de `/api/biblioteca` en `index.js`.
- Se exportó `obtenerCourseIdsDelAlumno` desde `tareas.service.js` para reutilizar la lógica de inscripciones.
- Se agregó `defParamCharset: 'utf8'` a Multer: sin esto, Busboy interpretaba los nombres UTF-8 como latin1 y guardaba “Guía” como “GuÃ­a”.
- Se añadió el enlace a `API_BIBLIOTECA.md` en `docs/AUTH.md`.

## 📁 Archivos clave

| Archivo | Responsabilidad |
|---|---|
| `selerium-backend/src/controllers/biblioteca.controller.js` | Recibe la petición, guarda el archivo y responde. |
| `selerium-backend/src/services/biblioteca.service.js` | Validaciones, permisos, filtros y borrado lógico. |
| `selerium-backend/src/routes/biblioteca.routes.js` | Rutas y roles. |
| `selerium-backend/docs/API_BIBLIOTECA.md` | Contrato completo para el frontend. |

## ✅ Verificación

- `GET /api/biblioteca` sin token → **401** en el smoke test local.
- La ruta quedó registrada y el servidor arranca con `MOCK_MODE=true STORAGE_DRIVER=local`.
- El CRUD completo necesita Firestore y datos reales de profesor, alumno y curso; no se ejecutó en modo mock.

## ⚠️ Pendientes

- Hacer commit de los archivos nuevos y de los ajustes en `index.js`, `upload.middleware.js`, `tareas.service.js` y `docs/AUTH.md`.
- Integrar la biblioteca en el frontend: hoy la vista de Alumnos es estática.
- Probar subida, listado, detalle y borrado con un profesor dueño del curso y un alumno inscrito.
- Revisar que los nombres con tildes/ñ se conserven también en el driver FTP.
