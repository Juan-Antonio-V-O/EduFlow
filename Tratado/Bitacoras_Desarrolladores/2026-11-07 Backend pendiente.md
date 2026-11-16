Relaciones: [[@BK2_Antonio]], [[00_Índice_Bitácoras]], [[Modelo_Firestore]], [[2026-11-07 Backend implementado]].

# 🚧 Backend pendiente — estado al 15 de noviembre de 2026

**Área:** Backend

**Estado:** 🟡 Migración, flag legacy, `/files`, validación de contenido, inscripciones, FTPS y P5 completados; quedan limpieza/respaldos, gestión de usuarios e integración del frontend

**Prioridad inmediata:** limpieza/respaldos e integración del frontend

## 🎯 Resumen

La migración de datos reales ya se aplicó el **14-nov-2026**. Los 4 cursos tienen profesor real y los 8 alumnos tienen al menos un curso. Lo que queda se divide en:

1. **P3 — Storage e infraestructura** — limpieza y respaldos. FTPS, `/files` y la validación de contenido ya están hechos.
2. **P4 — Módulos restantes** — API de inscripciones hecha; gestión de usuarios sigue pendiente. Anuncios, horarios, calendario y mensajes siguen estáticos por alcance.
3. **P5 — Calidad** — ✅ cerrado el 15-nov-2026 (tests, OpenAPI/Postman, validación, logger, modelo de usuario y README).
4. **Integración y operación** — conectar las vistas estáticas del frontend.
5. **Limpieza menor** — normalizar el rol del usuario seed `uid_prueba_001`.

## 1️⃣ Migración de datos — ✅ completada

Aplicada el **14-nov-2026** con `scripts/migrarDatosP2.js --apply`:

| Curso | Profesor |
|---|---|
| Historia de España | Ana Gómez (`profesor2@escuela.edu`) |
| Lengua y Literatura | Miguel Ángel Osnaya (`profesor3@escuela.edu`) |
| Biología Celular | Carlos Ramírez (`profesor1@escuela.edu`) |
| Matemáticas 101 | Carlos Ramírez (`profesor1@escuela.edu`) |

- **16 inscripciones activas**: Matemáticas 101 (8), Historia de España (3), Lengua y Literatura (3), Biología Celular (2).
- Las **2 inscripciones legacy** de `uid_prueba_001` ya estaban con borrado lógico; la migración no las modificó.
- El recurso **Apuntes de Biología Celular** ya tiene `uploadedBy` de Carlos.
- **0 referencias** a `uid_profesor_001` en cursos y recursos.
- Dry-run posterior: **0 operaciones pendientes**.

### Pendiente menor

`uid_prueba_001` (Juan Pérez, seed inicial) **sigue en Firestore** con rol `"Alumno"`. No se borró ni se modificó. Falta decidir si se normaliza su rol a `student` o se deja como histórico. Cualquier cambio debe ser un `update`, nunca un `delete`.

### Inconsistencias menores de datos

- `schedules` contiene un `courseId: "curso_biologia_102"` que no existe en `courses`.
- `teacherProfiles` solo tiene a Carlos y Ana; Miguel no tiene perfil. La API actual no usa esa colección.

## 2️⃣ P3 — Almacenamiento e infraestructura

### FTPS local activo y verificado — ✅ 15-nov-2026

- El adaptador soporta FTPS explícito mediante `FTP_SECURE=true` y `FTP_TLS_STRICT` (`false` en local por certificado autofirmado).
- `configurar-ftps.sh` generó `/etc/pki/tls/certs/selerium-ftp.crt` y su clave, y añadió a vsftpd un bloque TLS 1.2/1.3 con `force_local_logins_ssl` y `force_local_data_ssl`. Se guardó copia de `/etc/vsftpd/vsftpd.conf` antes de modificarlo.
- El handshake con `openssl s_client -starttls ftp` devolvió **TLSv1.3** y `Verify return code: 0 (ok)`.
- El adaptador sube y elimina archivos con FTPS; el archivo es visible desde un cliente con validación estricta de la CA local.
- Un cliente FTP plano recibe `530 Non-anonymous sessions must use encryption`: no se puede degradar la conexión.
- Prueba de extremo a extremo por la API en `:3999` con `MOCK_MODE=false`: **32/32** comprobaciones.
  - `POST /api/tareas/entregar` → `201`, archivo en FTPS y entrega en Firestore.
  - URL firmada → `200` con `application/pdf` y bytes idénticos.
  - Sin firma o con firma alterada → `403 FILE_URL_INVALID`.
  - Limpieza completa: entrega y archivo eliminados; Firestore volvió a 2 entregas.
- `ftp-server.sh` valida el certificado cuando `FTP_SECURE=true` y muestra el estado de FTPS.
- Documentación y diagnóstico en `selerium-backend/docs/FTPS.md`.
- **Pendiente solo en producción:** certificado real o de CA corporativa y `FTP_TLS_STRICT=true`.

### `/files` protegido con URLs firmadas — ✅ 14-nov-2026

- `index.js` ya no sirve `/files` como carpeta pública: exige `?exp=...&sig=...`.
- La firma es HMAC-SHA256 de la ruta y la expiración, con `FILES_SIGNING_SECRET` (o `JWT_SECRET` como respaldo).
- Los serializadores de entregas y biblioteca generan una URL nueva en cada respuesta; el `fileUrl` guardado en Firestore sigue siendo la URL canónica sin firma.
- Vigencia por defecto: **1 hora** (`FILES_URL_TTL_SECONDS=3600`).
- Sin firma, con firma alterada o vencida: `403 FILE_URL_INVALID`.
- El control de quién puede ver el archivo se aplica antes de firmar (rol, propietario o inscripción).
- En producción, nginx debe proxyear `/files` al backend o validar la misma firma con `secure_link`; servir la carpeta directamente anularía la protección.
- Ver `selerium-backend/docs/ARCHIVOS.md`.

### Validación de contenido real — ✅ 15-nov-2026

- `fileContent.middleware.js` valida la firma real (magic bytes) después de Multer y antes del controlador.
- Se comprueba el MIME declarado, la extensión y el contenido en las dos rutas de subida (`/api/tareas/entregar` y `/api/biblioteca`).
- DOC/XLS/PPT se distinguen por sus streams OLE2; DOCX/XLSX/PPTX se validan leyendo el directorio central del ZIP.
- Los `.txt` deben ser UTF-8 sin NUL ni controles binarios.
- Si falla: `400 INVALID_FILE_CONTENT`; el archivo no llega al almacenamiento.
- `/files` añade `X-Content-Type-Options: nosniff`.
- No se añadió ninguna dependencia nueva.
- Ver `selerium-backend/docs/ARCHIVOS.md`.

### Limpieza incompleta

- Biblioteca elimina el archivo físico al borrar un recurso.
- Las reentregas y las subidas fallidas limpian sus archivos.
- Falta un barrido de archivos huérfanos que no tengan documento en Firestore.
- Al borrar lógicamente una tarea, los archivos de sus entregas permanecen en disco.

### Sin respaldos

- No hay script ni documentación para respaldar `/srv/ftp/selerium`.
- Falta definir frecuencia, retención y restauración.

## 3️⃣ P4 — Módulos restantes

| Módulo | Estado | Notas |
|---|---|---|
| Cursos | ✅ Implementado | CRUD y permisos listos. |
| Inscripciones | ✅ Implementado (15-nov) | `GET/POST /api/cursos/:id/alumnos` y `DELETE /api/cursos/:id/alumnos/:studentId`, solo el profesor dueño. |
| Anuncios | ⏸️ Fuera de alcance | Hay 3 documentos seed, pero sin rutas. |
| Horarios | ⏸️ Fuera de alcance | Hay 2 documentos seed; uno apunta a un curso inexistente. |
| Eventos de calendario | ⏸️ Fuera de alcance | Hay 3 documentos seed, sin rutas. |
| Mensajes/comunicación | ⏸️ Fuera de alcance | Hay 2 documentos seed, sin rutas. |
| Gestión de usuarios/profesores | 🔴 Falta | El perfil solo permite cambiar `name`; no hay módulo admin/coordinador. |

La **API de inscripciones** ya está implementada y deja de depender de los scripts para el uso diario. El script `scripts/inscribirAlumnoCurso.js` se conserva como herramienta de migración/operación.

## 4️⃣ P5 — Calidad — ✅ cerrado (15-nov-2026)

| Punto | Estado | Detalle |
|---|---|---|
| Tests automatizados | ✅ Hecho | `node:test` nativo, **49/49**. Sin Jest/Supertest ni Firestore real. |
| OpenAPI / Postman | ✅ Hecho | `docs/openapi.yaml` (OpenAPI 3.1): 20 rutas, 30 operaciones, 33 esquemas. Importable en Postman. |
| Validación con zod | ✅ Hecho | `zod@4.6.7` en `src/validators/`; `400 VALIDATION_ERROR` con `details`. |
| Logger estructurado | ✅ Hecho | `src/utils/logger.js` con `LOG_LEVEL` y `LOG_FORMAT`. |
| `user.model.js` | ✅ Hecho | Roles, normalización, límites, campos públicos y serialización sin `passwordHash`. |
| README de arranque | ✅ Hecho | `README.md` raíz con instalación, variables, tests y frontend. |
| Manejador global de errores | ✅ Hecho | Implementado en `src/app.js` y `src/utils/responder-error.js`. |
| Formato de respuesta uniforme | ✅ Hecho | Auth ya devuelve `{ success: false, message, code }`; credenciales `401`, duplicados `409`, cuenta activada `409`. |

Detalle completo y verificación: `selerium-backend/docs/P5_CALIDAD.md`.

## 5️⃣ Integración y operación

- El frontend ya guarda el JWT y lo envía en `Authorization: Bearer <token>` para auth, clases y tareas. Inicio, calificaciones y biblioteca siguen siendo vistas estáticas.
- `ALLOW_LEGACY_UPLOAD` fue retirado el **14-nov**. `POST /api/tareas/entregar` siempre exige JWT e ignora `alumnoId`; sin token responde `401` (verificado con pruebas HTTP).
- El FTPS local está verificado y `ftp-server.sh` levanta FTP y backend juntos.
- Todos los alumnos ya ven al menos un curso: Carlos imparte Matemáticas 101 y Biología Celular; Ana, Historia de España; Miguel, Lengua y Literatura.
- La migración se aplicó sobre Firestore real. El `.env` local puede estar en `MOCK_MODE=true` para pruebas; para ver los datos migrados hay que arrancar el backend con `MOCK_MODE=false`.

## 🧭 Orden recomendado

1. **Limpieza y respaldos:** barrido de archivos huérfanos y política de backup/restauración.
2. **Integración del frontend:** conectar inscripciones, inicio, calificaciones y biblioteca.
3. **Gestión de usuarios/profesores** (módulo admin/coordinador), si entra en el alcance.
4. **Normalizar `uid_prueba_001`** (opcional, sin borrar el documento).

## ✅ Criterio para considerar cerrado el backend

- ✅ Los 4 cursos tienen profesor real y los alumnos están inscritos.
- ✅ No quedan referencias a `uid_profesor_001` en cursos y recursos.
- 🟡 El rol `"Alumno"` de `uid_prueba_001` sigue sin normalizar (decisión pendiente).
- ✅ `/files` no permite descargas anónimas: exige URL firmada y vigente.
- ✅ FTPS local activo y verificado con una entrega real (32/32 comprobaciones).
- ✅ Las subidas validan contenido real, no solo el MIME declarado (`400 INVALID_FILE_CONTENT`).
- ✅ Existe una suite automatizada de auth, permisos y subida: **49/49 tests** con `npm test`.
- ✅ El frontend envía el JWT en las rutas protegidas y `ALLOW_LEGACY_UPLOAD` fue retirado.
- ✅ Contrato OpenAPI publicado en `selerium-backend/docs/openapi.yaml`.
- ✅ Logger configurable y modelo de usuario centralizado.

## 🔗 Relacionado

- [[2026-11-07 Backend implementado]] — lo que ya está cerrado y verificado.
- [[00_Índice_Bitácoras]] — índice cronológico del proyecto.
- [[Modelo_Firestore]] — modelo de datos.
- `selerium-backend/docs/MIGRACION_P2.md` — detalles de la migración.
- `selerium-backend/docs/P5_CALIDAD.md` — cierre de calidad, tests y verificación.
- `selerium-backend/docs/openapi.yaml` — contrato OpenAPI 3.1 para Postman.
- `README.md` — instalación, variables, tests y frontend.
