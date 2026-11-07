Relaciones: [[@BK2_Antonio]], [[Arquitectura_BE]], [[Especificacion_API_REST]], [[Modelo_Firestore]], [[Sprint_01]], [[Backlog]].

# ⚙️ APIs P1 del backend

**Fecha:** 5 de noviembre de 2026  
**Área:** Backend (Node.js + Express + Firebase)  
**Estado:** ✅ Implementado; integración con el frontend pendiente  
**Commit:** `9169b2c` — Implementación de APIs P1

## 🎯 Objetivo

Cubrir el flujo P1 del backend: autenticación con JWT, CRUD de tareas, entrega y calificación de trabajos, historial de calificaciones y almacenamiento de archivos con un adaptador intercambiable (local/FTP).

## 🔐 Autenticación y JWT

- El login ahora devuelve `token`, `tokenType` y `expiresIn` además de los datos del usuario. La respuesta de activación sigue sin token.
- `JWT_SECRET` es obligatorio y debe tener al menos 32 caracteres; el servidor falla al arrancar si falta o es débil.
- Los tokens se firman con emisor `selerium-backend` y vencen en `8h` por defecto (`JWT_EXPIRES_IN`).
- El middleware `verifyTokenAndRole` valida `Authorization: Bearer <token>` y el rol antes de llegar al controlador.
- El login tiene límite de intentos (`LOGIN_RATE_MAX`, `LOGIN_RATE_WINDOW_MS`).
- `ALLOW_LEGACY_UPLOAD=true` permite subir entregas sin token usando `alumnoId` del body. Es solo para la transición del frontend.

## 📋 Tareas, entregas y calificaciones

| Método | Ruta | Rol | Acción |
|---|---|---|---|
| `POST` | `/api/tareas` | `teacher` | Crear tarea en un curso que imparte. |
| `GET` | `/api/tareas` | `student`, `teacher` | Alumno: tareas de sus cursos. Profesor: tareas que creó. |
| `GET` | `/api/tareas/:id` | `student`, `teacher` | Detalle con control de acceso. |
| `PATCH` | `/api/tareas/:id` | `teacher` dueño | Actualizar tarea. |
| `DELETE` | `/api/tareas/:id` | `teacher` dueño | Borrado lógico. |
| `POST` | `/api/tareas/entregar` | `student` (o legacy) | Subir/reentregar archivo en el campo `archivo`. |
| `GET` | `/api/tareas/:id/entregas` | `teacher` dueño | Listar entregas de la tarea. |
| `GET` | `/api/tareas/:id/mi-entrega` | `student` inscrito | Consultar la entrega propia. |
| `PATCH` | `/api/entregas/:id/calificar` | `teacher` dueño | Calificar y retroalimentar. |
| `GET` | `/api/calificaciones` | `student` | Historial de calificaciones. |

Reglas principales:

- El profesor solo opera sobre cursos que imparte (`courses.profesorId` o `teacherId`); si el curso no tiene profesor asignado, se permite para no bloquear la migración.
- El alumno solo ve tareas de cursos donde está inscrito (`enrollments` o `courses.enrolledStudents`).
- Las tareas y entregas usan borrado lógico; una reentrega borra la calificación anterior.
- El backend toma `studentId` del token (y `uploadedBy` en biblioteca), no del body; la excepción es el modo legacy de entrega.

## 🗄️ Almacenamiento de archivos

- `STORAGE_DRIVER=local | ftp | s3`. `local` y `ftp`/FTPS están implementados; `s3` queda reservado y responde `DRIVER_NOT_IMPLEMENTED`.
- El navegador siempre descarga por HTTP desde `FILES_BASE_URL` (`/files`); FTP solo se usa entre el backend y el servidor de archivos.
- Límite por archivo: `MAX_FILE_SIZE_MB=10` por defecto. Se valida el MIME contra la lista de `fileFilter.middleware.js`.
- La carpeta `selerium-backend/storage/` está en `.gitignore` para no subir archivos de desarrollo.

## 🧱 Infraestructura y errores

- Se agregó `.env.example` con todas las variables: Firebase, JWT, CORS, almacenamiento local/FTP y límites.
- CORS permite por defecto solo `localhost`/`127.0.0.1`; se puede ampliar con `CORS_ORIGINS`.
- Respuestas JSON uniformes con `ApiError`, `responderError` y `serializar`; se manejan errores de Multer (413/400), JSON inválido, rutas no encontradas y errores 500.
- `firebase.js` dejó de usar Firebase Storage; ahora solo inicializa Firestore y Auth.

## 🛠️ Scripts de migración

Los datos de prueba usaban UIDs ficticios (`uid_profesor_001`, `uid_prueba_001`) que no permiten validar propiedad ni inscripción. Se añadieron:

```bash
node scripts/asignarProfesorCurso.js <courseId> <emailProfesor>
node scripts/inscribirAlumnoCurso.js <courseId> <emailAlumno>
```

Ambos actualizan Firestore y no se ejecutan automáticamente.

## 📁 Archivos clave

| Archivo / carpeta | Responsabilidad |
|---|---|
| `selerium-backend/index.js` | Registro de rutas, CORS, `/files` y manejo global de errores. |
| `selerium-backend/src/config/auth.config.js` | Configuración JWT y modo legacy. |
| `selerium-backend/src/services/token.service.js` | Firma y verificación de tokens. |
| `selerium-backend/src/services/tareas.service.js` | Reglas de tareas y entregas. |
| `selerium-backend/src/services/storage/` | Adaptadores local y FTP/FTPS. |
| `selerium-backend/docs/AUTH.md` | Contrato de login/JWT para el frontend. |
| `selerium-backend/docs/API_TAREAS.md` | Contrato completo de tareas, entregas y calificaciones. |

## ✅ Verificación

Smoke test local con `MOCK_MODE=true STORAGE_DRIVER=local PORT=3999`:

- `GET /` → **200**.
- `POST /api/auth/login` con `alumno2@escuela.edu` / `password123` → **200** y JWT de 343 caracteres.
- `GET /api/tareas` sin token → **401**.
- `GET /api/tareas` con token → **503** `FIRESTORE_UNAVAILABLE` (esperado en modo mock).
- `GET /api/biblioteca` sin token → **401**.

No hay tests automatizados: `npm test` sigue siendo un placeholder que termina con error.

## ⚠️ Pendientes y notas

- El frontend debe guardar el JWT y enviarlo en `Authorization`; después cambiar `ALLOW_LEGACY_UPLOAD=false`.
- El `.env` local actual usa `STORAGE_DRIVER=ftp`; para pruebas sin servidor FTP, cambiar a `local`.
- Falta probar el CRUD completo contra Firestore real o el emulador; el smoke test solo validó arranque, login y protección de rutas.
- Implementar el driver S3 para despliegue.
- `serviceAccountKey.json` sigue trackeado en Git a pesar del `.gitignore`; hay que rotarlo y sacarlo del historial.
- El rol `coordinator` no está soportado por el backend.
