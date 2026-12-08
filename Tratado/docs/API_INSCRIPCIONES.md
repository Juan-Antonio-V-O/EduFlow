# API de inscripciones — Selerium Backend

Documento para el equipo de Frontend. Gestiona qué alumnos están inscritos en
cada curso.

Todas las rutas requieren el JWT obtenido en `POST /api/auth/login` (ver
`docs/AUTH.md`) y rol `teacher`. Además, el profesor debe ser **propietario
del curso**; en caso contrario recibe `403 NOT_COURSE_OWNER`.

```http
Authorization: Bearer <token>
```

## Modelo de una inscripción

Las inscripciones se guardan en la colección `enrollments`:

| Campo | Tipo | Descripción |
|---|---|---|
| `courseId` | string | ID del curso. |
| `studentId` | string | UID del alumno. |
| `grade` | number\|null | Calificación histórica. Se conserva al desinscribir. |
| `attendance` | number\|null | Asistencia (por defecto `100`). |
| `isDeleted` | boolean | Borrado lógico. |
| `createdAt` | Timestamp | Alta. |
| `updatedAt` | Timestamp | Última modificación. |
| `enrolledBy` | string | UID del profesor que inscribió (solo altas nuevas). |
| `deletedAt` | Timestamp\|null | Fecha del borrado lógico. |
| `deletedBy` | string\|null | UID del profesor que desinscribió. |

La API expone fechas ISO 8601 y los datos públicos del alumno:

```json
{
  "id": "curso_matematicas_101_Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
  "courseId": "curso_matematicas_101",
  "studentId": "Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
  "student": {
    "id": "Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
    "name": "Luis Martínez",
    "email": "alumno1@escuela.edu",
    "matricula": "A2026001"
  },
  "grade": null,
  "attendance": 100,
  "source": "enrollment",
  "createdAt": "2026-11-14T18:00:00.000Z",
  "updatedAt": "2026-11-14T18:00:00.000Z"
}
```

- `source: "enrollment"` indica una inscripción de la colección `enrollments`.
- `source: "embedded"` indica un alumno guardado en un arreglo legacy dentro
  del curso (`enrolledStudents`, `students` o `alumnos`). En ese caso `id`,
  `grade`, `attendance`, `createdAt` y `updatedAt` pueden ser `null`.
- Si la cuenta del alumno ya no existe o está borrada lógicamente,
  `student` es `null`, pero la inscripción sigue apareciendo para poder
  desinscribirlo.

## GET /api/cursos/:id/alumnos

Lista los alumnos inscritos en el curso, ordenados por nombre.

### Respuesta `200`

```json
{
  "success": true,
  "data": [
    {
      "id": "curso_matematicas_101_Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
      "courseId": "curso_matematicas_101",
      "studentId": "Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
      "student": {
        "id": "Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
        "name": "Luis Martínez",
        "email": "alumno1@escuela.edu",
        "matricula": "A2026001"
      },
      "grade": null,
      "attendance": 100,
      "source": "enrollment",
      "createdAt": "2026-11-14T18:00:00.000Z",
      "updatedAt": "2026-11-14T18:00:00.000Z"
    }
  ],
  "total": 1
}
```

No incluye inscripciones con `isDeleted: true`.

## POST /api/cursos/:id/alumnos

Inscribe a un alumno. Se debe enviar **exactamente uno** de estos campos:

| Campo | Descripción |
|---|---|
| `studentId` | UID del alumno. |
| `email` | Correo del alumno (se normaliza a minúsculas). |
| `matricula` | Matrícula (se normaliza a mayúsculas). |

### Body

```json
{
  "email": "alumno1@escuela.edu"
}
```

### Respuesta `201`

```json
{
  "success": true,
  "message": "Alumno inscrito correctamente.",
  "data": {
    "id": "curso_matematicas_101_Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
    "courseId": "curso_matematicas_101",
    "studentId": "Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
    "student": {
      "id": "Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
      "name": "Luis Martínez",
      "email": "alumno1@escuela.edu",
      "matricula": "A2026001"
    },
    "grade": null,
    "attendance": 100,
    "source": "enrollment",
    "createdAt": "2026-11-15T12:00:00.000Z",
    "updatedAt": "2026-11-15T12:00:00.000Z"
  }
}
```

Reglas:

- El usuario debe existir, no estar borrado lógicamente y tener rol `student`.
- Si ya hay una inscripción activa: `409 ALREADY_ENROLLED`.
- Si había una inscripción borrada lógicamente, se **reactiva** conservando
  `grade` y `attendance`. La respuesta es igual (`201`).
- Si el alumno solo estaba en un arreglo embebido legacy, se crea la
  inscripción y se elimina del arreglo para no duplicar la pertenencia.

## DELETE /api/cursos/:id/alumnos/:studentId

Desinscribe al alumno mediante **borrado lógico**. No elimina el documento de
`enrollments` ni la cuenta del alumno.

### Respuesta `200`

```json
{
  "success": true,
  "message": "Alumno desinscrito correctamente.",
  "data": {
    "courseId": "curso_matematicas_101",
    "studentId": "Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
    "enrollmentIds": ["curso_matematicas_101_Tpvrszn2gXb9qmKrZgWMr1OFI2R2"],
    "removedFromEmbedded": false,
    "deletedAt": "2026-11-15T12:05:00.000Z"
  }
}
```

- Si había varias inscripciones activas del mismo par (duplicados legacy), se
  desinscriben todas y se devuelven sus IDs.
- También se limpian los arreglos embebidos del curso si el alumno estaba en
  ellos; en ese caso `removedFromEmbedded` es `true`.
- Si no había ninguna inscripción activa ni referencia embebida:
  `404 ENROLLMENT_NOT_FOUND`.

## Códigos de error

| Código | HTTP | Cuándo |
|---|---|---|
| `VALIDATION_ERROR` | 400 | No se envió ningún identificador, se enviaron varios, o el valor no es texto. |
| `INVALID_STUDENT_ROLE` | 400 | El usuario existe pero no es `student`. |
| `UNAUTHORIZED` | 401 | Token ausente, inválido o expirado. |
| `FORBIDDEN` | 403 | El usuario no es `teacher`. |
| `NOT_COURSE_OWNER` | 403 | El profesor no imparte ese curso. |
| `COURSE_NOT_FOUND` | 404 | El curso no existe o fue eliminado lógicamente. |
| `STUDENT_NOT_FOUND` | 404 | No existe un alumno con ese UID, correo o matrícula. |
| `ENROLLMENT_NOT_FOUND` | 404 | El alumno no está inscrito en el curso. |
| `ALREADY_ENROLLED` | 409 | Ya existe una inscripción activa. |
| `FIRESTORE_UNAVAILABLE` | 503 | El servidor está en `MOCK_MODE`. |

## Notas para Frontend

- El listado de alumnos de un curso es la fuente para la vista de profesor;
  no hace falta consultar `users` por separado.
- Después de inscribir o desinscribir, el alumno ve el cambio en
  `GET /api/cursos` y en sus tareas/biblioteca sin pasos adicionales.
- Un curso recién creado no aparece para ningún alumno hasta que se le
  inscriba explícitamente.
- El borrado de un curso sigue bloqueado mientras tenga alumnos activos
  (`409 COURSE_NOT_EMPTY`). Desinscribe primero.
