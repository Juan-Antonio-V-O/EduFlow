# API de biblioteca — Selerium Backend

Documento para el equipo de Frontend. Todos los endpoints de biblioteca
requieren el JWT obtenido en `POST /api/auth/login` (ver `docs/AUTH.md`).

> Todas las rutas de biblioteca exigen token.

Header obligatorio:

```http
Authorization: Bearer <token>
```

## Roles y acceso

| Rol | Puede hacer |
|---|---|
| `teacher` | Subir recursos a cursos que imparte y eliminarlos. |
| `student` | Consultar los recursos de los cursos en los que está inscrito. |

Reglas:

- El `uploadedBy` y el nombre del profesor se toman del token, nunca del body.
- Un profesor solo puede subir o eliminar recursos de un curso que imparte
  (`courses.profesorId` o `courses.teacherId`). Los cursos antiguos sin
  profesor asignado se permiten para no bloquear la migración.
- Un alumno solo ve recursos de cursos donde está inscrito (`enrollments` o
  `courses.enrolledStudents`).
- El listado del profesor devuelve los recursos que **él subió**. El listado
  del alumno devuelve los recursos de **sus cursos**.
- El detalle permite al profesor que subió el recurso o al dueño actual del
  curso. El borrado exige ser dueño del curso.

## Formato de respuesta

Éxito:

```json
{
  "success": true,
  "message": "Texto opcional",
  "data": {}
}
```

Error:

```json
{
  "success": false,
  "message": "Descripción legible",
  "code": "CODIGO_INTERNO"
}
```

## Campos de un recurso

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `id` | string | Solo lectura | ID del documento en Firestore. |
| `title` | string | Sí | Título del recurso (máx. 200 caracteres). |
| `description` | string | No | Descripción (máx. 5000 caracteres). |
| `type` | string | No | Tipo pedagógico: `libro`, `apunte`, `video`, `audio`, etc. Por defecto `apunte`. |
| `courseId` | string | Sí | Curso al que pertenece. El profesor debe impartirlo. |
| `courseName` | string | Solo lectura | Nombre del curso (`courses.nombre`). |
| `courseSubject` | string|null | Solo lectura | Asignatura si el curso la tiene (`asignatura` o `subject`). |
| `uploadedBy` | string | Solo lectura | UID del profesor que subió el recurso. |
| `teacherName` | string|null | Solo lectura | Nombre del profesor que subió el recurso. |
| `fileUrl` | string | Sí* | URL HTTP de descarga. En archivos propios es una **URL firmada temporal**; en enlaces externos se conserva la original. |
| `storagePath` | string|null | Solo lectura | Ruta relativa dentro del almacenamiento (solo archivos subidos). |
| `fileName` | string|null | No | Nombre original para mostrar. En externos se puede enviar o se deduce de la URL. |
| `mimeType` | string|null | No | MIME del archivo. En subidas lo detecta Multer; en externos es opcional pero debe pertenecer a la lista permitida. |
| `size` | number|null | No | Tamaño en bytes. En subidas lo calcula el backend; en externos es opcional. |
| `format` | string|null | No | Etiqueta corta (`pdf`, `docx`, `mp4`, `enlace`, etc.). Se deduce de `mimeType`, del nombre o de la URL. |
| `coverUrl` | string|null | No | URL http/https de una imagen de portada. |
| `createdAt` | string|null | Solo lectura | Fecha ISO 8601 de creación. |
| `updatedAt` | string|null | Solo lectura | Fecha ISO 8601 de la última modificación. |
| `isDeleted` | boolean | Solo lectura | `false` mientras el recurso está visible. |

\* Se debe enviar un archivo en el campo `archivo` **o** una `fileUrl`
externa, pero nunca ambos. El backend devuelve `FILE_OR_URL_REQUIRED` o
`FILE_AND_URL_EXCLUSIVE` si no se cumple.

## Formatos y tamaño

- La subida usa `multipart/form-data` con el campo **`archivo`**.
- Los MIME permitidos son exactamente los de `fileFilter.middleware.js`:
  imágenes (jpg, png, webp, gif, bmp, tiff), documentos (pdf, doc, docx, xls,
  xlsx, ppt, pptx, txt), audio (mp3, wav), video (mp4, mov, avi) y
  comprimidos (zip, rar).
- El tamaño máximo por archivo se controla con `MAX_FILE_SIZE_MB` (10 MB por
  defecto). Si se supera, la respuesta es `413`.
- Antes de guardar se comprueba la **firma real** del archivo y que la
  extensión corresponda al MIME declarado. Si no coincide, responde
  `400 INVALID_FILE_CONTENT` y no se almacena nada. Ver `docs/ARCHIVOS.md`.
- Los archivos se guardan en `biblioteca/<courseId>/` usando el directorio
  local o el servidor FTP/FTPS configurado. El navegador **nunca** usa FTP:
  descarga por HTTP desde `FILES_BASE_URL` (por defecto `/files`).
- Los archivos propios se devuelven con una **URL firmada temporal** (1 hora
  por defecto). Si expira, vuelve a consultar el recurso. Ver
  `docs/ARCHIVOS.md`.

---

## 1. Crear recurso con archivo propio

`POST /api/biblioteca` — rol `teacher` — `multipart/form-data`

| Campo | Tipo | Obligatorio |
|---|---|---|
| `courseId` | texto | Sí |
| `title` | texto | Sí |
| `description` | texto | No |
| `type` | texto | No |
| `coverUrl` | texto | No |
| `archivo` | archivo | Sí (si no se usa `fileUrl`) |

Ejemplo con `curl`:

```bash
curl -X POST http://localhost:3000/api/biblioteca \
  -H "Authorization: Bearer <token>" \
  -F "courseId=curso_matematicas_101" \
  -F "title=Guía de límites y derivadas" \
  -F "description=Material de la unidad 3" \
  -F "type=apunte" \
  -F "archivo=@guia.pdf"
```

Respuesta `201`:

```json
{
  "success": true,
  "message": "Recurso de biblioteca creado correctamente.",
  "data": {
    "id": "abc123",
    "title": "Guía de límites y derivadas",
    "description": "Material de la unidad 3",
    "type": "apunte",
    "courseId": "curso_matematicas_101",
    "courseName": "Matemáticas II",
    "courseSubject": null,
    "uploadedBy": "uid_profesor",
    "teacherName": "Carlos Ramírez",
    "fileUrl": "http://localhost:3000/files/biblioteca/curso_matematicas_101/1730000000000_guia.pdf?exp=1735689600&sig=ejemplo_de_firma",
    "coverUrl": null,
    "storagePath": "biblioteca/curso_matematicas_101/1730000000000_guia.pdf",
    "fileName": "guia.pdf",
    "mimeType": "application/pdf",
    "size": 24576,
    "format": "pdf",
    "createdAt": "2026-11-06T15:00:00.000Z",
    "updatedAt": "2026-11-06T15:00:00.000Z",
    "isDeleted": false
  }
}
```

## 2. Crear recurso externo (video, enlace, PDF alojado fuera)

`POST /api/biblioteca` — rol `teacher` — `application/json`

```json
{
  "courseId": "curso_matematicas_101",
  "title": "Video: Introducción al álgebra",
  "description": "Clase grabada del tema 1",
  "type": "video",
  "fileUrl": "https://www.youtube.com/watch?v=ejemplo",
  "coverUrl": "https://images.example.com/portada.jpg",
  "mimeType": "video/mp4",
  "size": 104857600,
  "fileName": "introduccion-algebra.mp4"
}
```

Notas:

- `fileUrl` debe ser `http` o `https`.
- `mimeType` es opcional, pero si se envía debe estar en la lista permitida.
- `size` es opcional, pero si se envía debe ser un entero de bytes `>= 0`.
- `format` se deduce de `mimeType`, del nombre o de la URL. Para enlaces sin
  extensión queda como `enlace`.

## 3. Listar recursos

`GET /api/biblioteca` — roles `student` y `teacher`

Query params opcionales:

| Parámetro | Ejemplo | Descripción |
|---|---|---|
| `courseId` | `curso_matematicas_101` | Filtra por curso. Distingue mayúsculas. |
| `type` | `libro` | Filtra por tipo pedagógico. |
| `format` | `pdf` | Filtra por formato (`pdf`, `docx`, `mp4`, `enlace`...). |
| `search` | `limites` | Busca en título, descripción, tipo, formato, curso y profesor. No distingue acentos ni mayúsculas. |

`type=all`, `format=all` y `courseId=all` se interpretan como “sin filtro”,
igual que los selects del frontend.

Respuesta `200`:

```json
{
  "success": true,
  "data": [
    {
      "id": "abc123",
      "title": "Guía de límites y derivadas",
      "type": "apunte",
      "courseId": "curso_matematicas_101",
      "courseName": "Matemáticas II",
      "teacherName": "Carlos Ramírez",
      "fileUrl": "http://localhost:3000/files/biblioteca/curso_matematicas_101/1730000000000_guia.pdf?exp=1735689600&sig=ejemplo_de_firma",
      "format": "pdf",
      "size": 24576,
      "createdAt": "2026-11-06T15:00:00.000Z",
      "isDeleted": false
    }
  ],
  "total": 1
}
```

Comportamiento:

- **Profesor:** sus propios recursos (subidos por él).
- **Alumno:** recursos de todos los cursos donde está inscrito.
- Si un alumno filtra por un curso en el que no está inscrito, recibe `403`
  con código `NOT_ENROLLED`.
- Si un profesor filtra por un curso que no imparte, recibe `403` con código
  `NOT_COURSE_OWNER`.

## 4. Detalle de un recurso

`GET /api/biblioteca/:id` — roles `student` y `teacher`

- Profesor: debe ser quien subió el recurso o el dueño actual del curso.
- Alumno: debe estar inscrito en el curso del recurso.

Respuesta `200`: igual que en la creación, con el objeto en `data`.

Errores:

- `404 RESOURCE_NOT_FOUND`: no existe o fue eliminado lógicamente.
- `403 NOT_COURSE_OWNER`: el profesor no imparte el curso.
- `403 NOT_ENROLLED`: el alumno no está inscrito.
- `404 COURSE_NOT_FOUND` / `COURSE_DELETED`: el curso ya no está disponible.

## 5. Eliminar un recurso

`DELETE /api/biblioteca/:id` — rol `teacher`

Hace **borrado lógico** (`isDeleted: true`) y conserva el documento para no
perder el historial. Si el recurso tiene archivo propio, también se elimina
del almacenamiento después de actualizar Firestore.

Respuesta `200`:

```json
{
  "success": true,
  "message": "Recurso eliminado correctamente.",
  "data": {
    "id": "abc123",
    "deletedAt": "2026-11-06T15:30:00.000Z"
  }
}
```

- Un recurso ya eliminado responde `404 RESOURCE_NOT_FOUND`.
- Un alumno recibe `403` por rol.
- Un profesor que no imparte el curso recibe `403 NOT_COURSE_OWNER`.

## 6. Códigos de error habituales

| Código | HTTP | Cuándo aparece |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Falta un campo, texto demasiado largo, URL o tamaño inválido. |
| `FILE_OR_URL_REQUIRED` | 400 | No se envió ni archivo ni `fileUrl`. |
| `FILE_AND_URL_EXCLUSIVE` | 400 | Se enviaron archivo y `fileUrl` a la vez. |
| `INVALID_FILE_TYPE` | 400 | MIME fuera de la lista permitida. |
| `INVALID_FILE_CONTENT` | 400 | La firma real o la extensión no corresponden al MIME. |
| `NOT_ENROLLED` | 403 | El alumno no está inscrito en el curso. |
| `NOT_COURSE_OWNER` | 403 | El profesor no imparte el curso. |
| `RESOURCE_NOT_FOUND` | 404 | El recurso no existe o fue eliminado. |
| `COURSE_NOT_FOUND` | 404 | El curso no existe. |
| `FIRESTORE_UNAVAILABLE` | 503 | El servidor está en `MOCK_MODE=true`. |
| `FTP_CONNECT`, `FTP_UPLOAD`, `LOCAL_WRITE`... | 502 | Falló el almacenamiento de archivos. |
| `LIMIT_FILE_SIZE` | 413 | El archivo supera `MAX_FILE_SIZE_MB`. |

## 7. Datos existentes

La colección de Firestore es **`libraryResources`**, la misma que usan
`scripts/crearBiblioteca.js` y `scripts/implementarBorradoLogico.js`. Los
documentos antiguos que no tengan `isDeleted` se consideran visibles; los que
no tengan `storagePath` se tratan como recursos externos.

Los datos de prueba que aún usan `uid_profesor_001` o `uid_prueba_001` se
pueden migrar con `scripts/migrarDatosP2.js`. Ver `docs/MIGRACION_P2.md`.
