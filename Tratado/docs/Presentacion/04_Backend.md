# 04 · Backend

> **Idea central:** el backend es una API REST en Express 5 organizada por capas. Las rutas dicen *quién* puede entrar; los servicios deciden *qué* puede hacer cada usuario sobre cada recurso; Firestore guarda los datos y el adaptador de almacenamiento guarda los archivos.

---

## 1. Stack y puntos de entrada

| Pieza | Tecnología |
|---|---|
| Runtime | Node.js 20+ (probado con Node 22) |
| Framework HTTP | Express 5 |
| Base de datos | Firebase Firestore (Admin SDK) |
| Auth auxiliar | Firebase Auth (crear/actualizar usuarios) |
| Autenticación | JWT HS256 + bcrypt |
| Validación | Zod |
| Subidas | Multer (memoria) |
| FTP/FTPS | `basic-ftp` |
| Rate limit | `express-rate-limit` |
| Tests | `node:test` |

### Archivos de entrada

| Archivo | Función |
|---|---|
| `selerium-backend/index.js` | Carga `.env`, importa `app.js`, escucha el puerto y hace cierre ordenado con `SIGINT`/`SIGTERM`. |
| `selerium-backend/src/app.js` | Construye Express, monta CORS, JSON, `/files`, rutas, manejo de errores y 404. |
| `selerium-backend/src/config/firebase.js` | Inicializa Firebase Admin o devuelve `null` en `MOCK_MODE=true`. |
| `selerium-backend/src/config/auth.config.js` | Valida `JWT_SECRET` (mínimo 32) y define emisor, expiración y rate limit. |
| `selerium-backend/src/config/storage.config.js` | Único lugar que lee variables de archivos; falla rápido si la configuración es inválida. |

---

## 2. Estructura por capas

```
src/
├── app.js                 Express y middleware global
├── routes/                URL + método + middlewares
├── controllers/           Lee req, llama al servicio, responde JSON
├── services/              Reglas de negocio y acceso a Firestore
├── middlewares/           Auth, roles, upload, validación de archivos
├── models/                Usuario, roles, normalización
├── validators/            Esquemas Zod
├── config/                Firebase, JWT, storage
└── utils/                 ApiError, logger, serialización, respuestas
```

### Flujo de una petición

```mermaid
flowchart LR
    R[Request HTTP] --> CORS[CORS + JSON]
    CORS --> Route[Ruta]
    Route --> Auth[verifyTokenAndRole]
    Auth --> Valid[Validar body / archivo]
    Valid --> Ctrl[Controlador]
    Ctrl --> Service[Servicio]
    Service --> DB[(Firestore)]
    Service --> Storage[Storage local/FTP]
    Ctrl --> Res[Respuesta JSON]
    Service -. ApiError .-> Err[responderError]
    Err --> Res
```

**Regla de diseño:** los controladores no hablan directamente con Firestore (salvo casos puntuales de tareas/entregas) y los servicios no conocen `req`/`res`. Eso mantiene la lógica testeable y el HTTP reemplazable.

---

## 3. Tabla completa de rutas

### Autenticación y perfil

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| `POST` | `/api/auth/register` | Público | Crea usuario en Firebase Auth + Firestore, con rol `student` o `teacher`. |
| `POST` | `/api/auth/login` | Público + rate limit | Login por correo o matrícula; devuelve JWT o pide activación. |
| `POST` | `/api/auth/activate` | Público | Activa una cuenta no activada y guarda la nueva contraseña. |
| `GET` | `/api/auth/me` | `student`, `teacher` | Perfil público del usuario del token. |
| `PATCH` | `/api/auth/me` | `student`, `teacher` | Actualiza solo el nombre visible. |
| `POST` | `/api/auth/change-password` | `student`, `teacher` | Cambia la contraseña verificando la actual. |

### Cursos e inscripciones

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| `POST` | `/api/cursos` | `teacher` | Crea un curso propio. |
| `GET` | `/api/cursos` | `student`, `teacher` | Lista cursos del alumno inscrito o del profesor propietario. |
| `GET` | `/api/cursos/:id` | `student`, `teacher` | Detalle con control de acceso. |
| `PATCH` | `/api/cursos/:id` | `teacher` dueño | Actualiza nombre, descripción o portada. |
| `DELETE` | `/api/cursos/:id` | `teacher` dueño | Borrado lógico (`isDeleted=true`). |
| `GET` | `/api/cursos/:id/alumnos` | `teacher` dueño | Lista alumnos inscritos. |
| `POST` | `/api/cursos/:id/alumnos` | `teacher` dueño | Inscribe por `studentId`, email o matrícula. |
| `DELETE` | `/api/cursos/:id/alumnos/:studentId` | `teacher` dueño | Desinscribe con borrado lógico. |

### Tareas y entregas

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| `POST` | `/api/tareas` | `teacher` dueño del curso | Crea tarea. |
| `GET` | `/api/tareas` | `student`, `teacher` | Alumno: tareas de sus cursos + estado de entrega. Profesor: tareas que creó. |
| `GET` | `/api/tareas/:id` | `student`, `teacher` | Detalle con control de acceso; el alumno recibe `miEntrega`. |
| `PATCH` | `/api/tareas/:id` | `teacher` dueño | Actualiza título, descripción, fecha, nota máxima o adjunto. |
| `DELETE` | `/api/tareas/:id` | `teacher` dueño | Borrado lógico. |
| `POST` | `/api/tareas/entregar` | `student` inscrito | Sube o reemplaza la entrega (`multipart/form-data`). |
| `GET` | `/api/tareas/:id/entregas` | `teacher` dueño | Lista entregas de la tarea con datos del alumno. |
| `GET` | `/api/tareas/:id/mi-entrega` | `student` inscrito | Devuelve la entrega del alumno o `null`. |

### Calificaciones

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| `PATCH` | `/api/entregas/:id/calificar` | `teacher` dueño de la tarea | Califica una entrega y guarda feedback. |
| `GET` | `/api/calificaciones` | `student` | Historial del alumno + promedio + resumen por curso. |

### Biblioteca

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| `POST` | `/api/biblioteca` | `teacher` dueño del curso | Crea recurso con archivo propio o `fileUrl` externa. |
| `GET` | `/api/biblioteca` | `student`, `teacher` | Alumno: recursos de sus cursos. Profesor: los que subió. |
| `GET` | `/api/biblioteca/:id` | `student`, `teacher` | Detalle con control de acceso. |
| `DELETE` | `/api/biblioteca/:id` | `teacher` dueño | Borrado lógico. |

### Archivos y salud

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| `GET` | `/files/*` | URL firmada | Sirve un archivo interno si `exp` y `sig` son válidos. |
| `GET` | `/` | Público | Mensaje de salud de la API. |

---

## 4. Respuestas de la API

### Login exitoso

```json
{
  "requiresActivation": false,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "tokenType": "Bearer",
  "expiresIn": "8h",
  "data": {
    "status": "SUCCESS",
    "message": "Inicio de sesión exitoso.",
    "user": {
      "uid": "6srHNRY7NZVYanZtFIksVeaDgHr1",
      "name": "Alumno 2",
      "email": "alumno2@escuela.edu",
      "matricula": "A2024002",
      "role": "student"
    }
  }
}
```

### Primer acceso (requiere activación)

```json
{
  "requiresActivation": true,
  "data": {
    "status": "REQUIERES_ACTIVACION",
    "message": "Primer inicio de sesión detectado. Debe cambiar su contraseña.",
    "userId": "mock-uid-001",
    "email": "alumno@escuela.edu",
    "matricula": "A2024001",
    "role": "student"
  }
}
```

### Error uniforme

```json
{
  "success": false,
  "message": "No tienes permiso para realizar esta acción.",
  "code": "FORBIDDEN"
}
```

### Listado de tareas (alumno)

```json
{
  "success": true,
  "data": [
    {
      "id": "abc123",
      "courseId": "curso_matematicas_101",
      "teacherId": "uid_profesor_001",
      "title": "Ensayo sobre Álgebra Lineal",
      "description": "Subir un documento en PDF o Word...",
      "dueDate": "2026-11-10T23:59:59.000Z",
      "maxScore": 10,
      "attachmentUrl": null,
      "courseName": "Matemáticas",
      "teacherName": "Prof. Laura Torres",
      "hasSubmitted": true,
      "submissionStatus": "graded",
      "submissionId": "sub123",
      "submissionFileName": "ensayo.pdf",
      "grade": 9.5,
      "submittedAt": "2026-11-08T18:00:00.000Z",
      "isLate": false
    }
  ],
  "total": 1
}
```

### Entrega de archivo

```json
{
  "success": true,
  "message": "Tarea entregada y archivo almacenado correctamente.",
  "data": {
    "id": "sub123",
    "assignmentId": "abc123",
    "studentId": "uid_alumno",
    "fileUrl": "http://localhost:3000/files/tareas/abc123/uid_alumno/ensayo.pdf?exp=1794747027&sig=...",
    "storagePath": "tareas/abc123/uid_alumno/ensayo.pdf",
    "fileName": "ensayo.pdf",
    "mimeType": "application/pdf",
    "size": 245678,
    "submittedAt": "2026-11-08T18:00:00.000Z",
    "grade": null,
    "feedback": "",
    "isLate": false,
    "status": "submitted",
    "isDeleted": false,
    "tareaId": "abc123",
    "alumnoId": "uid_alumno",
    "esReentrega": false
  }
}
```

---

## 5. Reglas de negocio por módulo

### 5.1 Autenticación

- Roles permitidos: `student`, `teacher`.
- Matrícula: debe iniciar con `A` (alumno) o `P` (profesor), según el modelo.
- Contraseña: mínimo 8, máximo 128.
- El correo se normaliza a minúsculas; la matrícula a mayúsculas.
- `passwordHash` nunca se devuelve.
- Login por email o matrícula.
- Si `isActivated=false`, no se emite token: se pide activación.
- Si el rol no está permitido, `403 FORBIDDEN`.
- El login tiene rate limit: 20 intentos fallidos por 15 minutos por IP.
- El registro crea el usuario en Firebase Auth si puede; si falla, genera un ID de Firestore y continúa.

> El detalle está en [`05_Autenticacion_y_Roles.md`](05_Autenticacion_y_Roles.md).

### 5.2 Cursos e inscripciones

- Un profesor solo ve y administra los cursos donde es `profesorId` o `teacherId` (legado).
- Un alumno solo ve cursos donde está inscrito.
- La inscripción se guarda en `enrollments`; también se leen arreglos heredados (`enrolledStudents`, `students`, `alumnos`).
- No se crean inscripciones duplicadas activas: si existe una activa, `409`; si existe una borrada, se reactiva.
- Desinscribir es borrado lógico: se conserva el historial.
- El curso se borra lógicamente (`isDeleted=true`), no se elimina el documento.

### 5.3 Tareas y entregas

- Solo el profesor dueño del curso puede crear/editar/borrar tareas.
- Solo el alumno inscrito en el curso puede ver y entregar la tarea.
- El `studentId` se toma **siempre** de `req.user.uid`, nunca del body.
- Una tarea puede tener `dueDate`, `maxScore` (por defecto 10) y `attachmentUrl`.
- Una entrega es tardía si se sube después de `dueDate`.
- Reentregar actualiza **el mismo documento**, reinicia la calificación y elimina el archivo anterior.
- Calificar valida que la nota esté entre 0 y `maxScore`.
- El feedback tiene un máximo de 2000 caracteres.
- El historial normaliza cada nota a escala de 10 para promediar tareas con distinto `maxScore`.

### 5.4 Biblioteca

- Solo el profesor dueño del curso puede subir o eliminar recursos.
- Un recurso tiene **archivo propio o `fileUrl` externa, nunca ambos**.
- Un alumno solo ve recursos de sus cursos.
- El profesor ve los recursos que subió.
- Se guarda `fileName` (nombre original para mostrar) y `storedFileName` (nombre saneado en disco/FTP).
- El borrado es lógico.

---

## 6. Modelo de datos en Firestore

### 6.1 `users`

```json
{
  "name": "Alumno 2",
  "email": "alumno2@escuela.edu",
  "matricula": "A2024002",
  "role": "student",
  "passwordHash": "$2b$10$...",
  "isActivated": true,
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp",
  "activatedAt": "Timestamp"
}
```

- ID del documento: UID de Firebase Auth o ID generado por Firestore.
- `passwordHash`: bcrypt, nunca se serializa al cliente.
- `isActivated`: controla el flujo de primer acceso.

### 6.2 `courses`

```json
{
  "nombre": "Matemáticas",
  "descripcion": "Álgebra y geometría.",
  "coverUrl": "https://...",
  "profesorId": "uid_profesor_001",
  "teacherId": "uid_profesor_001",
  "isDeleted": false,
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

- La API expone `name`, `description`, `teacherId`, `teacherIds`.
- `teacherId` se conserva por compatibilidad con datos antiguos.

### 6.3 `enrollments`

```json
{
  "courseId": "curso_matematicas_101",
  "studentId": "uid_alumno",
  "grade": null,
  "attendance": null,
  "isDeleted": false,
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp",
  "enrolledBy": "uid_profesor",
  "updatedBy": "uid_profesor",
  "deletedAt": null,
  "deletedBy": null
}
```

### 6.4 `assignments`

```json
{
  "courseId": "curso_matematicas_101",
  "teacherId": "uid_profesor_001",
  "title": "Ensayo sobre Álgebra Lineal",
  "description": "Subir un documento en PDF o Word...",
  "dueDate": "Timestamp",
  "maxScore": 10,
  "attachmentUrl": null,
  "isDeleted": false,
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

### 6.5 `submissions`

```json
{
  "assignmentId": "abc123",
  "studentId": "uid_alumno",
  "fileUrl": "http://localhost:3000/files/tareas/abc123/uid_alumno/ensayo.pdf",
  "storagePath": "tareas/abc123/uid_alumno/ensayo.pdf",
  "fileName": "ensayo.pdf",
  "mimeType": "application/pdf",
  "size": 245678,
  "submittedAt": "Timestamp",
  "updatedAt": "Timestamp",
  "createdAt": "Timestamp",
  "grade": 9.5,
  "feedback": "Buen trabajo.",
  "gradedAt": "Timestamp",
  "gradedBy": "uid_profesor",
  "isLate": false,
  "isDeleted": false
}
```

> `fileUrl` se guarda **sin firma**. Al serializar, el backend genera una URL firmada nueva. Así una URL vieja no queda persistida.

### 6.6 `libraryResources`

```json
{
  "title": "Guía de álgebra",
  "description": "Material de apoyo.",
  "type": "apunte",
  "courseId": "curso_matematicas_101",
  "uploadedBy": "uid_profesor",
  "fileUrl": "http://localhost:3000/files/biblioteca/curso_matematicas_101/guia.pdf",
  "coverUrl": null,
  "storagePath": "biblioteca/curso_matematicas_101/guia.pdf",
  "fileName": "Guía de álgebra.pdf",
  "storedFileName": "Guia_de_algebra.pdf",
  "mimeType": "application/pdf",
  "size": 123456,
  "format": "pdf",
  "isDeleted": false,
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

### 6.7 Relaciones

```mermaid
erDiagram
    USERS ||--o{ COURSES : "profesorId"
    USERS ||--o{ ENROLLMENTS : "studentId"
    COURSES ||--o{ ENROLLMENTS : "courseId"
    COURSES ||--o{ ASSIGNMENTS : "courseId"
    USERS ||--o{ ASSIGNMENTS : "teacherId"
    ASSIGNMENTS ||--o{ SUBMISSIONS : "assignmentId"
    USERS ||--o{ SUBMISSIONS : "studentId"
    COURSES ||--o{ LIBRARYRESOURCES : "courseId"
    USERS ||--o{ LIBRARYRESOURCES : "uploadedBy"
```

### 6.8 Borrado lógico

Cursos, tareas, entregas y recursos usan `isDeleted: true` en lugar de borrar el documento. La ventaja es conservar historial y relaciones. El código filtra con `esVisible(datos) => datos.isDeleted !== true`.

Consecuencias:

- Las consultas deben filtrar `isDeleted`.
- Los documentos antiguos sin el campo se consideran visibles.
- Para "borrar" de verdad habría que limpiar Firestore y el almacenamiento por separado.

---

## 7. Errores y códigos HTTP

El backend usa `ApiError` para errores de negocio y un manejador global para el resto.

| Código | Cuándo |
|---|---|
| `400` | Validación, JSON mal formado, archivo inválido, campos faltantes. |
| `401` | Sin token, token inválido o expirado, credenciales incorrectas. |
| `403` | Rol incorrecto, recurso ajeno, firma de archivo inválida. |
| `404` | Recurso inexistente o ruta no encontrada. |
| `409` | Duplicado: correo, matrícula, inscripción activa, cuenta ya activada. |
| `413` | Archivo mayor al límite. |
| `502` | Fallo del almacenamiento externo (FTP). |
| `503` | Firestore no disponible (`MOCK_MODE=true`). |
| `500` | Error interno no controlado. |

**Formato uniforme**

```json
{
  "success": false,
  "message": "Mensaje legible",
  "code": "CODIGO_INTERNO"
}
```

**Detalles importantes**

- Los errores inesperados se registran en el logger y al cliente se le devuelve un mensaje genérico, sin stack trace.
- Los errores de Multer se convierten a JSON (`LIMIT_FILE_SIZE`, campos inesperados).
- Los errores de CORS se convierten en `403` con un mensaje que apunta a `CORS_ORIGINS`.
- Un JSON mal formado devuelve `400` con mensaje claro.
- Cualquier ruta inexistente devuelve JSON `404`, no HTML.

---

## 8. Configuración y variables de entorno

El backend lee `.env` al arrancar. Las variables principales:

| Variable | Efecto |
|---|---|
| `PORT` | Puerto HTTP (3000 por defecto). |
| `MOCK_MODE` | `true` desactiva Firebase y usa datos simulados solo en auth. |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Ruta al JSON de la cuenta de servicio. |
| `JWT_SECRET` | Firma de tokens; mínimo 32 caracteres o el servidor no arranca. |
| `JWT_EXPIRES_IN` | Vigencia (`8h`, `30m`, `7d`). |
| `LOGIN_RATE_MAX` | Intentos fallidos permitidos (20). |
| `LOGIN_RATE_WINDOW_MS` | Ventana del rate limit (900000 = 15 min). |
| `CORS_ORIGINS` | Lista separada por comas; vacío = solo localhost/127.0.0.1. |
| `STORAGE_DRIVER` | `local`, `ftp` o `s3` (reservado). |
| `FILES_BASE_URL` | URL pública de descarga. |
| `FILES_SIGNING_SECRET` | Secreto HMAC; si falta, usa `JWT_SECRET`. |
| `FILES_URL_TTL_SECONDS` | Vigencia de URLs firmadas (3600). |
| `FILES_STATIC_PATH` | Carpeta que Express publica en `/files` cuando el driver no es local. |
| `LOCAL_STORAGE_PATH` | Carpeta del driver local. |
| `FTP_*` | Host, puerto, usuario, contraseña, TLS, base path, timeout, verbose. |
| `MAX_FILE_SIZE_MB` | Límite por archivo (10). |

**Fallo rápido:** si `JWT_SECRET` es corto o `STORAGE_DRIVER=ftp` sin usuario/contraseña, el servidor no arranca. Es intencional: mejor fallar al inicio que a mitad de una operación.

---

## 9. CORS, JSON y logging

### CORS

- Sin `Origin` (curl, Postman, apps móviles) o `Origin: null` (`file://`): se permite.
- Si `CORS_ORIGINS` tiene valores, solo esos orígenes.
- Si está vacío, solo `localhost` y `127.0.0.1` en cualquier puerto.
- `credentials: true`.
- Un origen no permitido devuelve `403` con mensaje claro.

### JSON

- `express.json()` con límite por defecto de Express (100 kb).
- JSON inválido → `400`.
- Los archivos no pasan por JSON: usan `multipart/form-data` y Multer en memoria.

### Logging

- `LOG_LEVEL`: `debug`, `info`, `warn`, `error`.
- `LOG_FORMAT`: `text` para desarrollo, `json` para producción.
- Se registran errores inesperados y fallos de almacenamiento; no se registran contraseñas ni tokens.

### Cierre ordenado

`index.js` escucha `SIGINT` y `SIGTERM`, deja de aceptar peticiones y fuerza la salida a los 5 segundos si alguna conexión queda colgada.

---

## 10. Modo simulación (`MOCK_MODE=true`)

Qué hace:

- No inicializa Firebase; `db` y `auth` son `null`.
- `auth.service.js` usa tres usuarios simulados en memoria.
- Permite probar login, activación, JWT y 401/403 sin Firestore.
- `entregarTarea` tiene una rama de simulación que responde éxito sin guardar nada.

Qué **no** hace:

- Cursos, tareas, biblioteca, perfil y calificaciones responden `503 FIRESTORE_UNAVAILABLE`.
- `/api/auth/me` también responde `503` (el guard del frontend lo tolera).
- No hay persistencia: los usuarios creados en mock viven solo mientras el proceso está encendido.

**Usuarios mock**

| Email | Matrícula | Rol | Contraseña | Estado |
|---|---|---|---|---|
| `alumno@escuela.edu` | `A2024001` | `student` | `comodin123` | No activado |
| `alumno2@escuela.edu` | `A2024002` | `student` | `password123` | Activado |
| `profesor@escuela.edu` | `P2024001` | `teacher` | `password123` | Activado |

> Ideal para la prueba de autenticación. No lo uses para demostrar datos académicos.

---

## 11. Tests

```bash
cd selerium-backend
npm test
```

La suite usa `node:test`, `MOCK_MODE=true`, almacenamiento temporal y un JWT de prueba. **No toca Firestore ni el FTPS real.**

| Archivo | Qué cubre |
|---|---|
| `tests/http/auth.test.js` | Registro, login, activación, token, 401/403, 404, JSON inválido. |
| `tests/http/files.test.js` | Firma válida, firma alterada, expiración, archivo inexistente. |
| `tests/http/validacion.test.js` | Zod de cursos, tareas, entregas, biblioteca, archivos y rol antes del body. |
| `tests/unit/file-signature.test.js` | Magic bytes de PDF, PNG, texto y rechazo de contenido falso. |
| `tests/unit/logger.test.js` | Niveles y formato JSON. |
| `tests/unit/url-firmada.test.js` | HMAC, ruta, expiración, rutas peligrosas, URL codificada. |
| `tests/unit/user.model.test.js` | Roles, normalización, longitudes, serialización sin `passwordHash`. |

**Resultado verificado al escribir este paquete:** `49/49` pruebas pasando.

---

## 12. Seguridad: decisiones y riesgos

### Bien resuelto

- Contraseñas con bcrypt (costo 10), nunca en texto plano.
- `JWT_SECRET` obligatorio y de mínimo 32 caracteres.
- JWT con emisor y expiración; se verifica firma y emisor.
- Roles validados en ruta y en servicio.
- Propiedad del curso/tarea y inscripción del alumno validadas.
- `uid` siempre desde el token, nunca desde el body.
- Archivos validados por MIME, extensión y magic bytes.
- URLs de descarga firmadas y temporales; sin JWT en la URL.
- Rate limit en login.
- Errores sin stack trace al cliente.
- `passwordHash` excluido de las respuestas.

### Riesgos y deuda

| Riesgo | Impacto | Recomendación |
|---|---|---|
| `POST /api/auth/register` es público y acepta `role: "teacher"` | Cualquiera puede crearse una cuenta docente. | Restringir registro a invitación/admin o eliminar el rol del body público. |
| Activación por `userId` sin token de un solo uso | Si se conoce el correo, la matrícula o el UID de una cuenta sin activar, se puede fijar su contraseña; la rama de activación no verifica la contraseña actual. | Generar token de activación temporal, firmado y de un solo uso; verificar identidad antes de activar. |
| `serviceAccountKey.json` versionado | La clave privada de Firebase está en el historial de Git. | Rotar la clave, sacarla del índice y limpiar el historial. |
| Token remoto con credenciales embebidas | El remoto de Git contiene un token. | Rotar el token y reconfigurar `origin` sin credenciales. |
| Rol dentro del JWT | Un cambio de rol tarda hasta 8 h en aplicarse. | Tokens cortos + refresh, o consultar rol en Firestore para acciones críticas. |
| Sin revocación de tokens | Un token filtrado es válido hasta expirar. | Lista de revocación/refresh tokens o sesiones en servidor. |
| Login revela si el usuario existe | Enumeración de cuentas. | Mensaje genérico "Credenciales incorrectas". |
| Rate limit por IP | Detrás de un proxy, la IP puede ser la del proxy. | Configurar `trust proxy` correctamente. |
| Sin Helmet/HSTS | Faltan cabeceras de seguridad en producción. | Añadir Helmet y HTTPS en el despliegue. |
| CORS permite `Origin: null` | `file://` puede llamar a la API. | Restringir en producción. |
| Subidas en memoria | 10 MB por request; concurrencia alta consume RAM. | Limitar concurrencia o usar streaming a disco temporal. |
| Sin antivirus | Un archivo permitido podría contener malware. | Escaneo antivirus en producción. |
| Sin transacciones multi-documento | Puede haber inconsistencias si falla un paso. | Compensaciones (ya hay algunas) o transacciones. |

> Estos riesgos son parte del contexto del equipo. No hace falta esconderlos; hace falta demostrar que se conocen y que hay un plan.

---

## 13. Cómo se conecta con el frontend

1. El frontend calcula `http://<host-actual>:3000` (o `SELERIUM_API_URL`).
2. CORS valida el origen.
3. El login devuelve `{token, data.user}`.
4. El frontend guarda el token en `sessionStorage`.
5. Cada petición protegida envía `Authorization: Bearer <token>`.
6. El backend valida y responde JSON.
7. Si hay `401`, el cliente limpia sesión y redirige al login.
8. Si hay `403`, la vista muestra un mensaje de permisos.
9. Si hay `503`, la vista muestra que los datos no están disponibles (o el guard tolera en modo mock).

---

## 14. Cómo se conecta con Firestore y Storage

### Firestore

- `firebase-admin` se inicializa con la cuenta de servicio.
- `db` se importa en los servicios.
- Las consultas usan `collection().where().get()` y se filtran/ordenan en memoria cuando hace falta.
- El límite de 30 valores para `in` se maneja por grupos (`LIMITE_IN`).
- Los errores de Firestore se envuelven en `ApiError` cuando son de negocio; los inesperados se registran y devuelven `500`.

### Storage

- `src/services/storage/index.js` elige el driver según `STORAGE_DRIVER`.
- Todos los drivers cumplen `save(buffer, {fileName, mimeType, folder})`, `remove(storagePath)` y `getUrl(storagePath)`.
- El controlador no sabe si el archivo terminó en disco o en FTPS.
- `/files` se monta si el driver es `local` o si existe `FILES_STATIC_PATH`.

---

## 15. Cómo explicarlo en 30 segundos

> "El backend es Express por capas: rutas, controladores y servicios. La ruta valida el JWT y el rol; el servicio valida propiedad e inscripción. Firestore guarda usuarios, cursos, inscripciones, tareas, entregas y recursos. Los archivos se guardan con un driver intercambiable local o FTPS, y el navegador los descarga por `/files` con una URL firmada. Todo se prueba con 49 tests que no tocan Firestore ni el FTP real."

## 16. Preguntas probables

**¿Por qué no usan un ORM?**
Firestore no es relacional. El acceso se hace con el SDK y se encapsula en servicios. Un ORM no aportaría mucho y añadiría una capa.

**¿Dónde está la seguridad de roles?**
En dos capas: `verifyTokenAndRole` en la ruta y las comprobaciones de propiedad/inscripción en los servicios. La interfaz solo ayuda a la experiencia.

**¿Qué pasa si Firestore falla?**
Los servicios lanzan `ApiError` o el error se registra; el cliente recibe `500`/`503` con un mensaje uniforme. En modo mock, `503 FIRESTORE_UNAVAILABLE`.

**¿Cómo evitan que un alumno entregue por otro?**
El `studentId` se toma del token (`req.user.uid`), no del body. Además se valida que esté inscrito en el curso de la tarea.

**¿Cómo evitan que un profesor califique tareas de otro?**
La ruta exige `teacher` y el servicio verifica que la tarea pertenezca a un curso del que el profesor es dueño (`teacherId`/`profesorId`).

**¿Por qué hay `teacherId` y `profesorId`?**
Compatibilidad con datos antiguos. El código acepta ambos y recomienda migrar a `profesorId`.

**¿Hay transacciones?**
No en todos los flujos. Hay compensaciones, por ejemplo borrar el archivo si Firestore falla después de subirlo. Es una mejora pendiente para operaciones críticas.

**¿Cómo escalaría?**
Separar el frontend en un CDN, la API en contenedores, Firestore gestionado, el almacenamiento en S3/objeto y añadir caché/índices. El diseño por servicios facilita el cambio.

---

## 17. Enlaces

- Anterior: [`03_Frontend.md`](03_Frontend.md)
- Siguiente: [`05_Autenticacion_y_Roles.md`](05_Autenticacion_y_Roles.md)
- Archivos: [`06_FTP_y_Almacenamiento.md`](06_FTP_y_Almacenamiento.md)
- Tests y arranque: [`07_Puesta_en_Marcha_y_Pruebas.md`](07_Puesta_en_Marcha_y_Pruebas.md)
