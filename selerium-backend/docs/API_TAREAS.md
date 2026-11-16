# API de tareas, entregas y calificaciones — Selerium Backend

Documento para el equipo de Frontend. Todos los endpoints requieren el JWT
obtenido en `POST /api/auth/login` (ver `docs/AUTH.md`).

Header obligatorio en rutas protegidas:

```http
Authorization: Bearer <token>
```

## Roles

| Rol | Puede hacer |
|---|---|
| `teacher` | Crear/editar/eliminar sus tareas, ver entregas de sus tareas y calificarlas. |
| `student` | Ver tareas de sus cursos, entregar/reentregar y consultar sus calificaciones. |

Reglas de acceso:

- Un profesor solo administra tareas de cursos que imparte (`courses.profesorId`).
- Un alumno solo ve tareas de cursos donde está inscrito (`enrollments` o
  `courses.enrolledStudents`).
- Un profesor solo ve/califica entregas de tareas que él creó (`teacherId`).
- El `studentId` y el `teacherId` siempre se toman del token, nunca del body.

## Formato de respuesta

Todas las respuestas usan JSON:

```json
{
  "success": true,
  "message": "Texto opcional",
  "data": {}
}
```

En errores:

```json
{
  "success": false,
  "message": "Descripción legible",
  "code": "CODIGO_INTERNO"
}
```

## Fechas y campos

- `dueDate` se envía en ISO 8601, por ejemplo `"2026-12-31T23:59:59.000Z"`.
  Es opcional: si se omite, la tarea no tiene fecha límite.
- `maxScore` es opcional al crear y vale `10` por defecto. Debe ser mayor que 0.
- `grade` se valida contra el `maxScore` de la tarea.
- `attachmentUrl` es opcional y debe ser `http` o `https`.
- El `fileUrl` de las entregas es una **URL firmada temporal** (1 hora por
  defecto). Si expira, vuelve a consultar la tarea para obtener una nueva.
  Ver `docs/ARCHIVOS.md`.

---

## 1. Crear tarea

`POST /api/tareas` — rol `teacher`

```json
{
  "courseId": "curso_matematicas_101",
  "title": "Ejercicios de derivadas",
  "description": "Resolver los 8 ejercicios de la unidad 3.",
  "dueDate": "2026-12-31T23:59:59.000Z",
  "maxScore": 10,
  "attachmentUrl": "https://ejemplo.com/ejercicios.pdf"
}
```

Respuesta `201`:

```json
{
  "success": true,
  "message": "Tarea creada correctamente.",
  "data": {
    "id": "hlyz3P4V8Ky7ajBZmiQb",
    "courseId": "curso_matematicas_101",
    "teacherId": "uid_del_profesor",
    "title": "Ejercicios de derivadas",
    "description": "Resolver los 8 ejercicios de la unidad 3.",
    "dueDate": "2026-12-31T23:59:59.000Z",
    "maxScore": 10,
    "attachmentUrl": "https://ejemplo.com/ejercicios.pdf",
    "createdAt": "2026-11-06T01:32:00.000Z",
    "updatedAt": "2026-11-06T01:32:00.000Z",
    "isDeleted": false,
    "courseName": "Matemáticas 101",
    "teacherName": "Carlos Ruiz"
  }
}
```

Errores frecuentes:

| Código | Cuándo |
|---|---|
| `400` | Falta `courseId`/`title` o algún campo es inválido. |
| `403` | El profesor no imparte ese curso. |
| `404` | El curso no existe. |

## 2. Listar tareas

`GET /api/tareas` — roles `student` y `teacher`

### Profesor

Devuelve las tareas que él creó, ordenadas por fecha de creación descendente.

### Alumno

Devuelve las tareas de sus cursos, ordenadas por fecha límite ascendente.
Cada tarea incluye el estado de su entrega:

```json
{
  "success": true,
  "data": [
    {
      "id": "hlyz3P4V8Ky7ajBZmiQb",
      "courseId": "curso_matematicas_101",
      "teacherId": "uid_del_profesor",
      "title": "Ejercicios de derivadas",
      "description": "Resolver los 8 ejercicios de la unidad 3.",
      "dueDate": "2026-12-31T23:59:59.000Z",
      "maxScore": 10,
      "attachmentUrl": null,
      "createdAt": "2026-11-06T01:32:00.000Z",
      "updatedAt": "2026-11-06T01:32:00.000Z",
      "isDeleted": false,
      "courseName": "Matemáticas 101",
      "teacherName": "Carlos Ruiz",
      "hasSubmitted": true,
      "submissionStatus": "submitted",
      "submissionId": "jud8zBT78mVunLWcbpCC",
      "submissionFileName": "ensayo.pdf",
      "grade": null,
      "submittedAt": "2026-11-06T01:33:00.000Z",
      "isLate": false
    }
  ],
  "total": 1
}
```

Valores de `submissionStatus`:

| Valor | Significado |
|---|---|
| `pending` | No ha entregado y aún no vence la fecha límite. |
| `overdue` | No ha entregado y la fecha límite ya pasó. |
| `submitted` | Entregó a tiempo y aún no tiene calificación. |
| `late` | Entregó después de la fecha límite y aún no tiene calificación. |
| `graded` | Ya tiene calificación (puede haber sido tarde o a tiempo). |

## 3. Detalle de una tarea

`GET /api/tareas/:id` — roles `student` y `teacher`

El alumno recibe además `miEntrega` (objeto de entrega o `null`):

```json
{
  "success": true,
  "data": {
    "id": "hlyz3P4V8Ky7ajBZmiQb",
    "title": "Ejercicios de derivadas",
    "courseName": "Matemáticas 101",
    "teacherName": "Carlos Ruiz",
    "miEntrega": {
      "id": "jud8zBT78mVunLWcbpCC",
      "fileName": "ensayo.pdf",
      "fileUrl": "http://localhost:3000/files/tareas/.../ensayo.pdf?exp=1735689600&sig=ejemplo_de_firma",
      "submittedAt": "2026-11-06T01:33:00.000Z",
      "grade": null,
      "feedback": "",
      "isLate": false,
      "status": "submitted"
    }
  }
}
```

Si el alumno no está inscrito, responde `403`. Si la tarea no existe o fue
eliminada, responde `404`.

## 4. Actualizar tarea

`PATCH /api/tareas/:id` — rol `teacher` dueño de la tarea

Se puede enviar cualquiera de estos campos:

```json
{
  "title": "Título nuevo",
  "description": "Descripción nueva",
  "dueDate": "2027-01-15T23:59:59.000Z",
  "maxScore": 20,
  "attachmentUrl": null
}
```

No se puede cambiar `courseId` ni `teacherId`. Si no se envía ningún campo
válido, responde `400`.

## 5. Eliminar tarea

`DELETE /api/tareas/:id` — rol `teacher` dueño de la tarea

Hace un borrado lógico (`isDeleted: true`). Las entregas y calificaciones se
conservan para el historial académico, pero la tarea deja de aparecer en los
listados y su detalle responde `404`.

```json
{
  "success": true,
  "message": "Tarea eliminada correctamente.",
  "data": {
    "id": "hlyz3P4V8Ky7ajBZmiQb",
    "deletedAt": "2026-11-06T01:34:11.842Z"
  }
}
```

## 6. Entregar o reentregar

`POST /api/tareas/entregar` — rol `student`

Petición `multipart/form-data`:

| Campo | Obligatorio | Descripción |
|---|---|---|
| `archivo` | Sí | Archivo de la entrega. |
| `tareaId` | Sí | ID de la tarea. |

```js
const formData = new FormData();
formData.append('archivo', fileInput.files[0]);
formData.append('tareaId', 'ID_DE_LA_TAREA');

// No envíes alumnoId: el backend lo toma del token.
// No definas Content-Type: el navegador pone el boundary.

const response = await fetch('http://localhost:3000/api/tareas/entregar', {
  method: 'POST',
  headers: { Authorization: `Bearer ${token}` },
  body: formData,
});
```

Respuesta `201` en la primera entrega y `200` en una reentrega:

```json
{
  "success": true,
  "message": "Tarea entregada y archivo almacenado correctamente.",
  "data": {
    "id": "jud8zBT78mVunLWcbpCC",
    "assignmentId": "hlyz3P4V8Ky7ajBZmiQb",
    "studentId": "uid_del_alumno",
    "fileUrl": "http://localhost:3000/files/tareas/.../ensayo.pdf?exp=1735689600&sig=ejemplo_de_firma",
    "storagePath": "tareas/.../ensayo.pdf",
    "fileName": "ensayo.pdf",
    "mimeType": "application/pdf",
    "size": 248000,
    "submittedAt": "2026-11-06T01:33:00.000Z",
    "grade": null,
    "feedback": "",
    "gradedAt": null,
    "gradedBy": null,
    "isLate": false,
    "status": "submitted",
    "isDeleted": false,
    "tareaId": "hlyz3P4V8Ky7ajBZmiQb",
    "alumnoId": "uid_del_alumno",
    "esReentrega": false
  }
}
```

Notas:

- Si el alumno ya había entregado, se actualiza el mismo documento, se
  reemplaza el archivo y se **reinician** `grade`, `feedback`, `gradedAt` y
  `gradedBy`. El campo `esReentrega` será `true`.
- Una entrega después de `dueDate` se acepta, pero se marca `isLate: true`.
- El archivo anterior se elimina del almacenamiento cuando la reentrega se
  registra correctamente.
- Tipos permitidos: imágenes, PDF, Word, Excel, PowerPoint, texto, audio,
  video, zip y rar. El límite de tamaño se configura con `MAX_FILE_SIZE_MB`.
- Antes de guardar se comprueba la **firma real** del archivo y que la
  extensión corresponda al MIME declarado. Si no coincide, responde
  `400 INVALID_FILE_CONTENT` y no se almacena nada. Ver `docs/ARCHIVOS.md`.

Errores frecuentes:

| Código | Cuándo |
|---|---|
| `400` | Falta el archivo o `tareaId`. |
| `400 INVALID_FILE_TYPE` | El MIME declarado no está permitido. |
| `400 INVALID_FILE_CONTENT` | La firma real o la extensión no corresponden al MIME. |
| `401` | Falta el token, es inválido o expiró. |
| `403` | El alumno no está inscrito en el curso de la tarea. |
| `404` | La tarea no existe o fue eliminada. |
| `413` | El archivo supera el tamaño máximo. |
| `502` | Falló el almacenamiento (FTP caído, permisos, etc.). |

### Autenticación de la entrega

Esta ruta siempre exige un JWT con rol `student`. El alumno se toma de
`req.user.uid`; el campo `alumnoId` del formulario se ignora. Sin token la
respuesta es `401`; con un rol distinto, `403`.

## 7. Listar entregas de una tarea

`GET /api/tareas/:id/entregas` — rol `teacher` dueño de la tarea

```json
{
  "success": true,
  "data": [
    {
      "id": "jud8zBT78mVunLWcbpCC",
      "assignmentId": "hlyz3P4V8Ky7ajBZmiQb",
      "studentId": "uid_del_alumno",
      "fileName": "ensayo.pdf",
      "fileUrl": "http://localhost:3000/files/tareas/.../ensayo.pdf?exp=1735689600&sig=ejemplo_de_firma",
      "submittedAt": "2026-11-06T01:33:00.000Z",
      "grade": null,
      "feedback": "",
      "gradedAt": null,
      "gradedBy": null,
      "isLate": false,
      "status": "submitted",
      "student": {
        "id": "uid_del_alumno",
        "name": "María Fernanda",
        "email": "alumno2@escuela.edu",
        "matricula": "A2026002"
      },
      "studentName": "María Fernanda",
      "studentEmail": "alumno2@escuela.edu",
      "studentMatricula": "A2026002"
    }
  ],
  "total": 1,
  "tarea": {
    "id": "hlyz3P4V8Ky7ajBZmiQb",
    "title": "Ejercicios de derivadas",
    "maxScore": 10
  }
}
```

## 8. Consultar mi entrega

`GET /api/tareas/:id/mi-entrega` — rol `student`

Devuelve `200` con `data: null` si el alumno todavía no ha entregado:

```json
{
  "success": true,
  "data": null,
  "tareaId": "hlyz3P4V8Ky7ajBZmiQb"
}
```

Si ya entregó, `data` es el objeto de entrega (mismo formato que en el
apartado 6).

## 9. Calificar una entrega

`PATCH /api/entregas/:id/calificar` — rol `teacher` dueño de la tarea

```json
{
  "grade": 9.5,
  "feedback": "Buen trabajo, revisa la notación del último ejercicio."
}
```

- `grade` debe ser un número entre `0` y el `maxScore` de la tarea.
- `feedback` es opcional, máximo 2000 caracteres.
- Se puede volver a calificar; se sobrescribe la nota anterior.

Respuesta `200`:

```json
{
  "success": true,
  "message": "Entrega calificada correctamente.",
  "data": {
    "id": "jud8zBT78mVunLWcbpCC",
    "assignmentId": "hlyz3P4V8Ky7ajBZmiQb",
    "studentId": "uid_del_alumno",
    "grade": 9.5,
    "feedback": "Buen trabajo, revisa la notación del último ejercicio.",
    "gradedAt": "2026-11-06T01:33:25.411Z",
    "gradedBy": "uid_del_profesor",
    "status": "graded",
    "studentName": "María Fernanda"
  }
}
```

## 10. Historial de calificaciones

`GET /api/calificaciones` — rol `student`

Devuelve únicamente las entregas calificadas del alumno autenticado,
ordenadas por fecha de calificación descendente.

```json
{
  "success": true,
  "data": [
    {
      "id": "jud8zBT78mVunLWcbpCC",
      "assignmentId": "hlyz3P4V8Ky7ajBZmiQb",
      "assignmentTitle": "Ejercicios de derivadas",
      "assignmentDeleted": false,
      "courseId": "curso_matematicas_101",
      "courseName": "Matemáticas 101",
      "fileName": "ensayo.pdf",
      "submittedAt": "2026-11-06T01:33:00.000Z",
      "grade": 9.5,
      "maxScore": 10,
      "gradeSobre10": 9.5,
      "feedback": "Buen trabajo.",
      "gradedAt": "2026-11-06T01:33:25.411Z",
      "isLate": false,
      "status": "graded"
    }
  ],
  "resumen": {
    "total": 1,
    "promedioSobre10": 9.5,
    "porCurso": [
      {
        "courseId": "curso_matematicas_101",
        "courseName": "Matemáticas 101",
        "total": 1,
        "promedioSobre10": 9.5
      }
    ]
  }
}
```

- `gradeSobre10` normaliza la nota según el `maxScore` de cada tarea, para
  poder promediar tareas con distinta escala.
- Si una tarea fue eliminada lógicamente, su calificación se conserva y
  `assignmentDeleted` será `true`.
- Si el alumno reentrega, la calificación anterior se borra y la entrega deja
  de aparecer aquí hasta que el profesor vuelva a calificar.

---

## Resumen de endpoints

| Método | Ruta | Rol |
|---|---|---|
| `POST` | `/api/tareas` | `teacher` |
| `GET` | `/api/tareas` | `student`, `teacher` |
| `GET` | `/api/tareas/:id` | `student`, `teacher` |
| `PATCH` | `/api/tareas/:id` | `teacher` dueño |
| `DELETE` | `/api/tareas/:id` | `teacher` dueño |
| `POST` | `/api/tareas/entregar` | `student` |
| `GET` | `/api/tareas/:id/entregas` | `teacher` dueño |
| `GET` | `/api/tareas/:id/mi-entrega` | `student` inscrito |
| `PATCH` | `/api/entregas/:id/calificar` | `teacher` dueño |
| `GET` | `/api/calificaciones` | `student` |

## Códigos de error generales

| Código | Significado |
|---|---|
| `400` | Datos inválidos, MIME no permitido o contenido que no coincide. |
| `401` | Token ausente, inválido o expirado. |
| `403` | Rol incorrecto o sin permiso sobre el curso/tarea. |
| `404` | Tarea, entrega o curso inexistente (o tarea eliminada). |
| `413` | Archivo demasiado grande. |
| `500` | Error interno del servidor. |
| `502` | Falló el almacenamiento de archivos. |
| `503` | Firestore no disponible (`MOCK_MODE=true`). |

## Scripts auxiliares para datos existentes

Los cursos creados por los scripts de prueba tienen
`profesorId: "uid_profesor_001"`, que no corresponde a una cuenta real.
Para que un profesor real pueda crear tareas en ellos:

```bash
node scripts/asignarProfesorCurso.js <courseId> <emailProfesor>
```

Ejemplo:

```bash
node scripts/asignarProfesorCurso.js curso_matematicas_101 profesor1@escuela.edu
```

Para inscribir a un alumno real en un curso, la vía recomendada es la API de
inscripciones (`docs/API_INSCRIPCIONES.md`). El script se conserva para
operaciones de migración:

```bash
node scripts/inscribirAlumnoCurso.js <courseId> <emailAlumno>
```

Ejemplo:

```bash
node scripts/inscribirAlumnoCurso.js curso_matematicas_101 alumno2@escuela.edu
```

Ambos scripts actualizan Firestore y no se ejecutan automáticamente.
