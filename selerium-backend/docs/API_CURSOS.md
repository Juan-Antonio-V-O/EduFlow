# API de cursos — Selerium Backend

Documento para el equipo de Frontend. Todos los endpoints de cursos requieren
el JWT obtenido en `POST /api/auth/login` (ver `docs/AUTH.md`).

Header obligatorio:

```http
Authorization: Bearer <token>
```

## Roles y acceso

| Rol | Puede hacer |
|---|---|
| `teacher` | Listar los cursos que imparte, consultar su detalle, crear cursos, actualizarlos y borrarlos lógicamente. |
| `student` | Listar y consultar únicamente los cursos en los que está inscrito. |

Reglas:

- El profesor dueño de un curso se toma de `courses.profesorId` o, en datos
  antiguos, de `courses.teacherId`. La API expone ambos como `teacherIds`.
- Un profesor solo puede editar o borrar cursos de los que es propietario.
- Un alumno solo puede ver cursos donde tenga una inscripción activa
  (`enrollments` o los arreglos `courses.enrolledStudents`, `students`,
  `alumnos`).
- El propietario y el ID del curso son inmutables: no se pueden cambiar por
  `PATCH`.
- El borrado es lógico (`isDeleted: true`) y **solo se permite si el curso no
  tiene tareas, recursos de biblioteca ni alumnos activos**. Así se evita que
  P1/P2 sigan mostrando contenido de un curso eliminado.
- La inscripción de alumnos se gestiona desde el módulo de inscripciones
  (`docs/API_INSCRIPCIONES.md`): `GET/POST /api/cursos/:id/alumnos` y
  `DELETE /api/cursos/:id/alumnos/:studentId`, siempre con el profesor dueño.
  Un curso recién creado no aparecerá para los alumnos hasta que se les
  inscriba.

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

## Campos de un curso

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `id` | string | Solo lectura | ID del documento en Firestore. Los cursos nuevos usan ID automático; los antiguos conservan su ID personalizado. |
| `name` | string | Sí al crear | Nombre del curso (máx. 150 caracteres). Se guarda en `courses.nombre`. |
| `description` | string | No | Descripción (máx. 2000 caracteres). Se guarda en `courses.descripcion`. |
| `coverUrl` | string\|null | No | URL http/https de la imagen de portada (máx. 2048 caracteres). |
| `teacherId` | string\|null | Solo lectura | UID del primer profesor propietario. |
| `teacherIds` | string[] | Solo lectura | Todos los UIDs propietarios detectados en `profesorId`/`teacherId`. |
| `teacherName` | string\|null | Solo lectura | Nombre del primer profesor propietario. |
| `createdAt` | string\|null | Solo lectura | Fecha ISO 8601 de creación. |
| `updatedAt` | string\|null | Solo lectura | Fecha ISO 8601 de la última modificación. |
| `isDeleted` | boolean | Solo lectura | `false` mientras el curso está visible. |

## POST /api/cursos

Crea un curso para el profesor autenticado. El propietario se toma del token,
nunca del body.

### Body

```json
{
  "name": "Matemáticas Avanzadas",
  "description": "Cálculo diferencial e integral.",
  "coverUrl": "https://example.com/portada.jpg"
}
```

`description` y `coverUrl` son opcionales.

### Respuesta `201`

```json
{
  "success": true,
  "message": "Curso creado correctamente.",
  "data": {
    "id": "AbC123XyZ",
    "name": "Matemáticas Avanzadas",
    "description": "Cálculo diferencial e integral.",
    "coverUrl": "https://example.com/portada.jpg",
    "teacherId": "4ZVPb9xlf9hT8nqznO5seA1iSsl1",
    "teacherIds": ["4ZVPb9xlf9hT8nqznO5seA1iSsl1"],
    "teacherName": "Carlos Ramírez",
    "createdAt": "2026-11-06T12:00:00.000Z",
    "updatedAt": "2026-11-06T12:00:00.000Z",
    "isDeleted": false
  }
}
```

### Errores

| Código | HTTP | Cuándo |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Falta `name`, excede el máximo o `coverUrl` no es http/https. |
| `FORBIDDEN` | 403 | El usuario no es `teacher`. |
| `FIRESTORE_UNAVAILABLE` | 503 | El servidor está en `MOCK_MODE`. |

## GET /api/cursos

Lista cursos según el rol:

- `teacher`: cursos donde figura como propietario.
- `student`: cursos donde tiene inscripción activa.

### Respuesta `200`

```json
{
  "success": true,
  "data": [
    {
      "id": "curso_matematicas_101",
      "name": "Matemáticas 101",
      "description": "Álgebra básica",
      "coverUrl": null,
      "teacherId": "4ZVPb9xlf9hT8nqznO5seA1iSsl1",
      "teacherIds": ["4ZVPb9xlf9hT8nqznO5seA1iSsl1"],
      "teacherName": "Carlos Ramírez",
      "createdAt": "2026-11-05T18:46:58.000Z",
      "updatedAt": null,
      "isDeleted": false
    }
  ],
  "total": 1
}
```

El listado no incluye cursos con `isDeleted: true`.

## GET /api/cursos/:id

Devuelve el detalle de un curso.

- Profesor: debe ser propietario del curso.
- Alumno: debe estar inscrito en el curso.

### Respuesta `200`

```json
{
  "success": true,
  "data": {
    "id": "curso_matematicas_101",
    "name": "Matemáticas 101",
    "description": "Álgebra básica",
    "coverUrl": null,
    "teacherId": "4ZVPb9xlf9hT8nqznO5seA1iSsl1",
    "teacherIds": ["4ZVPb9xlf9hT8nqznO5seA1iSsl1"],
    "teacherName": "Carlos Ramírez",
    "createdAt": "2026-11-05T18:46:58.000Z",
    "updatedAt": null,
    "isDeleted": false
  }
}
```

### Errores

| Código | HTTP | Cuándo |
|---|---|---|
| `COURSE_NOT_FOUND` | 404 | El ID no existe o el curso está borrado lógicamente. |
| `NOT_COURSE_OWNER` | 403 | El profesor no imparte ese curso. |
| `NOT_ENROLLED` | 403 | El alumno no está inscrito en ese curso. |

## PATCH /api/cursos/:id

Actualiza los campos editables. Solo el profesor dueño.

### Body

Se puede enviar uno o varios campos:

```json
{
  "name": "Matemáticas Avanzadas",
  "description": "Nuevo temario.",
  "coverUrl": "https://example.com/nueva-portada.jpg"
}
```

También se puede limpiar un campo opcional:

```json
{
  "description": "",
  "coverUrl": null
}
```

### Respuesta `200`

```json
{
  "success": true,
  "message": "Curso actualizado correctamente.",
  "data": {
    "id": "AbC123XyZ",
    "name": "Matemáticas Avanzadas",
    "description": "Nuevo temario.",
    "coverUrl": "https://example.com/nueva-portada.jpg",
    "teacherId": "4ZVPb9xlf9hT8nqznO5seA1iSsl1",
    "teacherIds": ["4ZVPb9xlf9hT8nqznO5seA1iSsl1"],
    "teacherName": "Carlos Ramírez",
    "createdAt": "2026-11-06T12:00:00.000Z",
    "updatedAt": "2026-11-06T12:30:00.000Z",
    "isDeleted": false
  }
}
```

### Errores

| Código | HTTP | Cuándo |
|---|---|---|
| `VALIDATION_ERROR` | 400 | No se envió ningún campo válido o un valor no cumple el formato. |
| `COURSE_OWNER_IMMUTABLE` | 400 | Se intentó cambiar `profesorId`, `teacherId`, `courseId` o `id`. |
| `COURSE_NOT_FOUND` | 404 | El curso no existe o está borrado. |
| `NOT_COURSE_OWNER` | 403 | El profesor no es el dueño del curso. |

## DELETE /api/cursos/:id

Borrado lógico del curso. Solo el profesor dueño.

El curso debe estar vacío:

- Sin tareas activas en `assignments`.
- Sin recursos activos en `libraryResources`.
- Sin inscripciones activas en `enrollments` ni alumnos embebidos en el
  documento del curso.

### Respuesta `200`

```json
{
  "success": true,
  "message": "Curso eliminado correctamente.",
  "data": {
    "id": "AbC123XyZ",
    "deletedAt": "2026-11-06T13:00:00.000Z"
  }
}
```

### Errores

| Código | HTTP | Cuándo |
|---|---|---|
| `COURSE_NOT_FOUND` | 404 | El curso no existe o ya está borrado. |
| `NOT_COURSE_OWNER` | 403 | El profesor no es el dueño del curso. |
| `COURSE_NOT_EMPTY` | 409 | El curso todavía tiene tareas, recursos o alumnos activos. El mensaje indica cuántos. |

Ejemplo de respuesta `409`:

```json
{
  "success": false,
  "message": "No se puede eliminar el curso porque todavía tiene 2 tareas, 1 recurso de biblioteca y 3 alumnos inscritos. Elimina o archiva ese contenido primero.",
  "code": "COURSE_NOT_EMPTY"
}
```

## Códigos de error del módulo

| Código | HTTP | Significado |
|---|---|---|
| `UNAUTHORIZED` | 401 | No se envió token. |
| `FORBIDDEN` | 403 | El rol no puede realizar la operación. |
| `COURSE_NOT_FOUND` | 404 | Curso inexistente o borrado lógicamente. |
| `NOT_COURSE_OWNER` | 403 | El profesor no imparte el curso. |
| `NOT_ENROLLED` | 403 | El alumno no está inscrito en el curso. |
| `COURSE_OWNER_IMMUTABLE` | 400 | Se intentó transferir el curso o cambiar su ID. |
| `COURSE_NOT_EMPTY` | 409 | El curso todavía tiene contenido activo. |
| `VALIDATION_ERROR` | 400 | Datos de entrada inválidos. |
| `FIRESTORE_UNAVAILABLE` | 503 | Firestore no está disponible (`MOCK_MODE`). |

## Notas para el frontend

- Guardar el `id` que devuelve `POST /api/cursos`: es el `courseId` que se usa
  en tareas y biblioteca.
- Después de crear un curso, el profesor ya lo ve en `GET /api/cursos`, pero
  los alumnos no lo verán hasta que se les inscriba.
- Si `GET /api/cursos` devuelve `[]` para un alumno, revisar sus inscripciones
  con `GET /api/cursos/:id/alumnos` desde el profesor dueño e inscribirlo con
  `POST /api/cursos/:id/alumnos` (ver `docs/API_INSCRIPCIONES.md`).
- El borrado de un curso no elimina tareas, recursos ni inscripciones: por
  seguridad, primero hay que vaciarlo con los endpoints de cada módulo.
