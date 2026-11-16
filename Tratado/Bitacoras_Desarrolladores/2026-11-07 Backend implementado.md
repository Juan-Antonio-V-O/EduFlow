Relaciones: [[@BK2_Antonio]], [[00_Índice_Bitácoras]], [[Modelo_Firestore]], [[2026-11-07 Backend pendiente]].

# ✅ Backend implementado — estado al 7 de noviembre de 2026

**Área:** Backend  
**Estado:** ✅ Implementado y commiteado  
**Alcance:** P0 (autenticación y seguridad), P1 (tareas y entregas), P2 (biblioteca), cursos y perfil

## 🎯 Resumen

El backend ya cubre el flujo principal del campus: autenticación con JWT, tareas y entregas, calificaciones, biblioteca de recursos, cursos y perfil del usuario. Los módulos nuevos comparten el middleware de autenticación, el manejo global de errores y un formato de respuesta uniforme.

La lista original de pendientes quedó parcialmente desactualizada: el login **sí devuelve token**, el middleware **ya usa JWT** y las rutas de tareas, biblioteca, cursos y perfil **ya están protegidas**. El **14-nov-2026** se completaron además la migración de datos reales y la protección de `/files`; el **15-nov** se añadieron la validación del contenido real de las subidas, la API de inscripciones, FTPS local y el cierre de P5 (tests, OpenAPI, zod, logger, modelo de usuario y README).

## 🔄 Actualización 2026-11-14 — migración de datos aplicada

Se ejecutó `scripts/migrarDatosP2.js --apply` con el mapeo aprobado:

- **Historia de España** → Ana Gómez (`profesor2@escuela.edu`).
- **Lengua y Literatura** → Miguel Ángel Osnaya (`profesor3@escuela.edu`).
- **Biología Celular** → Carlos Ramírez (`profesor1@escuela.edu`).
- **Matemáticas 101** → Carlos Ramírez (`profesor1@escuela.edu`).

Resultado:

- **15 inscripciones nuevas**; quedaron **16 activas** en total (Matemáticas 101: 8, Historia: 3, Lengua: 3, Biología: 2).
- **2 inscripciones legacy** de `uid_prueba_001` permanecen con borrado lógico.
- El recurso **Apuntes de Biología Celular** quedó con `uploadedBy` de Carlos.
- **0 referencias** a `uid_profesor_001` en cursos y recursos.
- `uid_prueba_001` **sigue en Firestore** con rol `"Alumno"`; no se borró ni se modificó.
- Dry-run posterior: **0 operaciones pendientes**.

> La migración no escribe en `users`: solo lee esa colección para validar correos y roles.

### Retiro del flag legacy (2026-11-14)

- Se eliminó `allowLegacyUpload` de `src/config/auth.config.js` y el fallback a `req.body.alumnoId`.
- `POST /api/tareas/entregar` ahora exige JWT con rol `student`; ignora `alumnoId` y sin token responde `401`.
- `.env.example` ya no documenta `ALLOW_LEGACY_UPLOAD`.

### Protección de `/files` con URLs firmadas (2026-11-14)

- `index.js` monta `/files` con `verificarFirmaArchivo` antes de `express.static`.
- La firma es HMAC-SHA256 de `"<ruta>\n<exp>"` con `FILES_SIGNING_SECRET` (o `JWT_SECRET` como respaldo).
- Los serializadores de entregas y biblioteca devuelven `fileUrl` firmadas; el valor guardado en Firestore sigue siendo la URL canónica sin firma.
- TTL configurable con `FILES_URL_TTL_SECONDS` (1 hora por defecto).
- Sin firma, alterada o expirada: `403 FILE_URL_INVALID`.
- Documentación: `selerium-backend/docs/ARCHIVOS.md`.

### Validación del contenido real de las subidas (2026-11-15)

- `src/utils/file-signature.js` detecta la firma (magic bytes) del archivo y comprueba que coincida con el MIME declarado.
- `src/middlewares/fileContent.middleware.js` se ejecuta entre Multer y el controlador en `POST /api/tareas/entregar` y `POST /api/biblioteca`.
- Se exige también que la extensión del nombre coincida con el MIME y con la firma real.
- DOC/XLS/PPT se distinguen por sus streams OLE2; DOCX/XLSX/PPTX se validan leyendo el directorio central del ZIP.
- `.txt` debe ser UTF-8 sin NUL ni controles binarios.
- Si falla, el archivo no llega al almacenamiento y la respuesta es `400 INVALID_FILE_CONTENT`.
- `/files` añade `X-Content-Type-Options: nosniff`.
- No se añadió ninguna dependencia: el detector es propio.

### API de inscripciones (2026-11-15)

- `GET /api/cursos/:id/alumnos` lista los alumnos del curso, incluyendo los guardados en arreglos legacy.
- `POST /api/cursos/:id/alumnos` inscribe por `studentId`, `email` o `matricula`.
- `DELETE /api/cursos/:id/alumnos/:studentId` desinscribe con borrado lógico y conserva la calificación.
- Solo el profesor propietario del curso puede usar las tres rutas.
- Si ya hay una inscripción activa responde `409 ALREADY_ENROLLED`; si estaba borrada lógicamente, la reactiva.
- Los duplicados legacy se desinscriben todos y también se limpian los arreglos embebidos del curso.
- Documentación: `selerium-backend/docs/API_INSCRIPCIONES.md`.

### FTPS local (2026-11-15)

- vsftpd exige FTPS explícito (`AUTH TLS`) con TLS 1.2/1.3 y rechaza el FTP plano.
- `configurar-ftps.sh` genera un certificado autofirmado con SAN `DNS:localhost,IP:127.0.0.1`, guarda copia de la configuración y añade el bloque TLS.
- `.env`: `FTP_SECURE=true` y `FTP_TLS_STRICT=false` (certificado autofirmado local); en producción se usará un certificado real y `FTP_TLS_STRICT=true`.
- `ftp-server.sh` valida el certificado cuando `FTP_SECURE=true` y muestra el estado de FTPS.
- Documentación: `selerium-backend/docs/FTPS.md`.

### P5 — Calidad del backend (2026-11-15)

- **Tests:** suite con `node:test` nativo y `node:assert/strict`; **49/49** en verde. Usa `MOCK_MODE=true`, almacenamiento temporal y secretos de prueba; no toca Firestore ni FTPS.
- **OpenAPI:** `docs/openapi.yaml` (OpenAPI 3.1) con 20 rutas, 30 operaciones y 33 esquemas; validado con Redocly e importable en Postman.
- **Validación:** `zod@4.6.7` y `validarBody` en auth, perfil, cursos, inscripciones, tareas, entregas y biblioteca. Devuelve `400 VALIDATION_ERROR` con `details: [{ field, message }]`.
- **Logger:** `src/utils/logger.js` con niveles `debug|info|warn|error` y formato `text|json` mediante `LOG_LEVEL` y `LOG_FORMAT`.
- **Modelo de usuario:** `src/models/user.model.js` centraliza roles, normalización, límites y serialización sin `passwordHash`.
- **README:** `README.md` raíz con estructura, instalación, variables, tests, OpenAPI/Postman y frontend.
- **Errores de auth uniformes:** `{ success: false, message, code }`; credenciales inválidas `401 INVALID_CREDENTIALS`, duplicados `409`, cuenta ya activada `409 ALREADY_ACTIVATED`.
- **Refactor de arranque:** `src/app.js` exporta la app Express (base de tests) e `index.js` solo escucha y cierra ordenadamente.
- Documentación: `selerium-backend/docs/P5_CALIDAD.md`.

## 🔐 P0 — Autenticación y seguridad

- El login devuelve `token`, `tokenType: "Bearer"` y los datos públicos del usuario.
- Las contraseñas se guardan con **bcrypt** en Firestore; el flujo de activación permite establecer la contraseña definitiva en el primer inicio.
- El middleware `verifyTokenAndRole` valida firma, emisor y expiración del JWT, y aplica guardas por rol (`student`, `teacher`).
- Las respuestas de autenticación usan códigos estables:
  - `401 UNAUTHORIZED` para token ausente, inválido o expirado.
  - `403 FORBIDDEN` para rol insuficiente.
- CORS está restringido mediante `CORS_ORIGINS`; un origen no permitido recibe `403`.
- El login tiene rate limiting configurable con `LOGIN_RATE_WINDOW_MS` y `LOGIN_RATE_MAX`.
- `POST /api/tareas/entregar` exige token, verifica el rol `student`, toma el alumno de `req.user` y comprueba que la tarea pertenezca a un curso en el que esté inscrito.
- El flag `ALLOW_LEGACY_UPLOAD` fue retirado el 14-nov; la ruta siempre exige JWT e ignora `alumnoId`.

**Documentación:** `selerium-backend/docs/AUTH.md`

## 📝 P1 — Tareas, entregas y calificaciones

| Método | Ruta | Rol | Acción |
|---|---|---|---|
| `POST` | `/api/tareas` | `teacher` | Crear tarea. |
| `GET` | `/api/tareas` | `student`, `teacher` | Alumno: tareas pendientes. Profesor: tareas creadas. |
| `GET` | `/api/tareas/:id` | `student`, `teacher` | Detalle con control de acceso. |
| `PATCH` | `/api/tareas/:id` | `teacher` dueño | Editar tarea. |
| `DELETE` | `/api/tareas/:id` | `teacher` dueño | Borrado lógico. |
| `POST` | `/api/tareas/entregar` | `student` | Subir o reemplazar una entrega. |
| `GET` | `/api/tareas/:id/entregas` | `teacher` dueño | Listar entregas de la tarea. |
| `GET` | `/api/tareas/:id/mi-entrega` | `student` | Consultar la entrega propia. |
| `PATCH` | `/api/entregas/:id/calificar` | `teacher` dueño | Calificación y feedback. |
| `GET` | `/api/calificaciones` | `student` | Historial de calificaciones. |

- Se validan fecha límite, entrega duplicada, reentrega, tarea inexistente y curso correcto.
- Las colecciones se mantienen como **`assignments`** y **`submissions`**, igual que los seeds y scripts existentes.
- En una reentrega se elimina el archivo anterior; si la subida falla, se limpia el archivo huérfano.

**Commit:** `9169b2c` — Implementación de APIs P1  
**Documentación:** `selerium-backend/docs/API_TAREAS.md`

## 📚 P2 — Biblioteca de recursos

| Método | Ruta | Rol | Acción |
|---|---|---|---|
| `POST` | `/api/biblioteca` | `teacher` | Crear recurso con archivo o URL externa. |
| `GET` | `/api/biblioteca` | `student`, `teacher` | Listar y filtrar por curso, tipo, formato o texto. |
| `GET` | `/api/biblioteca/:id` | `student`, `teacher` | Detalle con control de acceso. |
| `DELETE` | `/api/biblioteca/:id` | `teacher` dueño | Borrado lógico y eliminación del archivo físico. |

- El profesor solo administra recursos de los cursos que imparte.
- El alumno solo ve recursos de los cursos en los que está inscrito.
- Se reutiliza el adaptador de almacenamiento local/FTP y la validación MIME existente.
- Límite de 10 MB por archivo; los nombres UTF-8 se conservan correctamente.
- El borrado es lógico (`isDeleted: true`) y después se intenta eliminar el archivo físico.

**Commit:** `f1a186d` — Implementación de API de biblioteca P2  
**Documentación:** `selerium-backend/docs/API_BIBLIOTECA.md`

## 🎓 Cursos

| Método | Ruta | Rol | Acción |
|---|---|---|---|
| `POST` | `/api/cursos` | `teacher` | Crear curso; el profesor se toma del token. |
| `GET` | `/api/cursos` | `student`, `teacher` | Profesor: cursos propios. Alumno: cursos inscritos. |
| `GET` | `/api/cursos/:id` | `student`, `teacher` | Detalle con control de acceso. |
| `PATCH` | `/api/cursos/:id` | `teacher` dueño | Actualizar nombre o descripción. |
| `DELETE` | `/api/cursos/:id` | `teacher` dueño | Borrado lógico seguro. |

- El borrado se bloquea si el curso todavía tiene tareas, recursos de biblioteca o alumnos activos.
- Desde el 14-nov los 4 cursos tienen profesor real; no quedan cursos con `uid_profesor_001`.

**Commit:** `b592396` — Implementación de API de cursos  
**Documentación:** `selerium-backend/docs/API_CURSOS.md`

## 👤 Perfil y cambio de contraseña

| Método | Ruta | Acción |
|---|---|---|
| `GET` | `/api/auth/me` | Perfil público del usuario autenticado. |
| `PATCH` | `/api/auth/me` | Actualizar únicamente el nombre visible. |
| `POST` | `/api/auth/change-password` | Cambiar la contraseña verificando la actual. |

- El `uid` se toma siempre del JWT, nunca del body.
- Nunca se devuelve ni se registra `passwordHash`.
- Correo, matrícula y rol son inmutables desde este módulo.
- El cambio de contraseña actualiza primero Firestore (fuente de verdad del login) y después Firebase Auth si la cuenta existe allí.
- Los JWT ya emitidos siguen siendo válidos hasta que expiren; no hay invalidación global de sesiones.

**Commit:** `fb85e2c` — Implementación de perfil y cambio de contraseña  
**Documentación:** `selerium-backend/docs/API_PERFIL.md`

## 🧱 Infraestructura común

- Manejador global de errores en `index.js`, con soporte para `ApiError`, JSON mal formado, errores de Multer y CORS.
- Utilidad `responderError` para respuestas uniformes.
- Rutas no encontradas devuelven JSON en lugar de HTML.
- Los módulos nuevos usan el formato `{ success, message, data, code }`.
- El script de migración `scripts/migrarDatosP2.js` existe y trabaja en modo dry-run por defecto; solo escribe con `--apply`.
- La migración completa se aplicó el 14-nov: 4 cursos con profesor real y 16 inscripciones activas. El dry-run actual reporta 0 escrituras pendientes.

## ✅ Verificación realizada

- Cursos: 59 comprobaciones funcionales y 9 comprobaciones compactas de regresión.
- Perfil: 25 comprobaciones, incluyendo login con la contraseña nueva y rechazo de la anterior.
- Todos los datos temporales de prueba fueron eliminados.

### Verificación de la migración (2026-11-14)

- **12 usuarios** intactos: 3 profesores, 8 alumnos y el seed `uid_prueba_001`.
- **4 cursos** con profesor real.
- **16 inscripciones activas** (2 legacy con borrado lógico).
- **0 inscripciones activas inválidas**.
- **0 referencias** a `uid_profesor_001` en cursos y recursos.
- **3 recursos** de biblioteca, todos con uploader real.
- **1 tarea** y **2 entregas** sin cambios.
- Dry-run posterior: **0 operaciones pendientes**.

### Verificación del retiro legacy (2026-11-14)

- Sin token, incluso enviando `alumnoId`: `401 UNAUTHORIZED`.
- Token inválido: `401 UNAUTHORIZED`.
- Token válido de alumno: la petición pasa la autenticación; sin archivo responde `400`.
- `GET /api/tareas` con token: `200`.

### Verificación de `/files` (2026-11-14)

- URL firmada válida: `200`, con `Cache-Control: private, max-age=3599`.
- URL sin firma: `403 FILE_URL_INVALID`.
- Firma alterada: `403 FILE_URL_INVALID`.
- Firma expirada: `403 FILE_URL_INVALID`.
- Archivo inexistente con firma válida: `404` (no revela archivos a terceros).
- Serializadores comprobados: entrega interna → URL firmada; recurso externo → URL original sin firma.

### Verificación de la validación de contenido (2026-11-15)

- Validador directo: **31/31** casos correctos, cubriendo los 21 MIME permitidos y los rechazos por firma, extensión, ZIP, OOXML, texto binario y MIME desconocido.
- Pruebas HTTP con Multer: **8/8** correctas.
- Rutas reales con servidor en `MOCK_MODE=true`:
  - PDF falso: `400 INVALID_FILE_CONTENT`.
  - PDF válido: `200`.
  - DOCX inválido en tareas y biblioteca: `400 INVALID_FILE_CONTENT`.
  - Sin token: `401 UNAUTHORIZED`.
- No se escribió en Firestore ni en el almacenamiento durante estas pruebas.

### Verificación de inscripciones (2026-11-15)

- **25/25** comprobaciones HTTP contra Firestore real.
- Permisos: profesora dueña `200`; otro profesor `403 NOT_COURSE_OWNER`; alumno `403 FORBIDDEN`; sin token `401`.
- Validaciones: dos identificadores `400`; correo inexistente `404`; profesor como alumno `400 INVALID_STUDENT_ROLE`.
- Ciclo completo: alta por matrícula `201`, duplicado `409`, listado actualizado, baja `200`, segunda baja `404`, reinscripción `201` conservando el mismo documento.
- El alumno ve el curso al inscribirse y deja de verlo al desinscribirse (`GET /api/cursos`).
- Alumno embebido legacy: listado con `source: "embedded"`, baja con `removedFromEmbedded: true` y arreglo limpio.
- Los documentos temporales se eliminaron al terminar; Firestore quedó en 4 cursos y 18 inscripciones (16 activas, 2 legacy borradas).

### Verificación de FTPS (2026-11-15)

- Handshake con `openssl s_client -starttls ftp`: **TLSv1.3** y `Verify return code: 0 (ok)`.
- `save()` y `remove()` por FTPS; el archivo quedó visible desde un cliente con validación estricta de la CA local y se eliminó después.
- FTP plano rechazado con `530 Non-anonymous sessions must use encryption`.
- Entrega real por la API en un backend temporal `:3999` con `MOCK_MODE=false`: **32/32** comprobaciones.
  - `POST /api/tareas/entregar` → `201`, archivo en FTPS y entrega en Firestore.
  - URL firmada → `200`, `application/pdf` y bytes idénticos.
  - Sin firma o con firma alterada → `403 FILE_URL_INVALID`.
  - Firestore guardó la URL canónica sin firma, el MIME y el tamaño.
- Limpieza completa: entrega y archivo eliminados; Firestore volvió a 2 entregas y no quedaron restos en el directorio remoto.

### Verificación de P5 (2026-11-15)

- `npm test`: **49/49** tests correctos.
- `docs/openapi.yaml`: válido con Redocly; único aviso informativo el servidor literal `http://localhost:3000`.
- Suite aislada: `MOCK_MODE=true`, `STORAGE_DRIVER=local` sobre carpeta temporal y `LOG_LEVEL=error`.
- Cobertura: modelo de usuario, logger, auth y permisos, validación HTTP, URLs firmadas, `/files` y magic bytes.
- `node --check` sobre el código y `git diff --check` sin errores.

## 📦 Commits relevantes

| Commit | Contenido |
|---|---|
| `9169b2c` | APIs P1: tareas, entregas y calificaciones. |
| `f1a186d` | API de biblioteca P2. |
| `b592396` | API de cursos. |
| `fb85e2c` | Perfil y cambio de contraseña. |

## 🔗 Relacionado

- [[2026-11-07 Backend pendiente]] — lo que falta por implementar, migrar y verificar.
- [[00_Índice_Bitácoras]] — índice cronológico del proyecto.
- [[Modelo_Firestore]] — modelo de datos.
- `selerium-backend/docs/P5_CALIDAD.md` — cierre de P5 y detalle de la suite.
- `selerium-backend/docs/openapi.yaml` — contrato OpenAPI 3.1.
- `README.md` — arranque, variables y comandos.
