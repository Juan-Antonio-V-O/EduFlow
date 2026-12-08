# Migración de datos P2 — cursos, inscripciones y biblioteca

Este documento explica cómo pasar los datos de prueba originales a las cuentas
reales sin romper P1/P2.

> **Estado:** migración aplicada el **14-nov-2026**. Este documento se conserva
> como referencia del proceso y de las decisiones tomadas.

## Estado inicial detectado (antes de la aplicación parcial)

| Colección | Situación |
|---|---|
| `courses` | Los 4 cursos siguen con `profesorId: "uid_profesor_001"`, un UID ficticio. |
| `enrollments` | Hay 2 inscripciones duplicadas del usuario legacy `uid_prueba_001` (rol `"Alumno"`, no `"student"`) en `curso_matematicas_101`. |
| `libraryResources` | 3 recursos con `uploadedBy: "uid_profesor_001"`. Uno de ellos (`Apuntes de Biología Celular`) apunta al `courseId` inexistente `curso_biologia_102`; el curso real es `SF1I4eve4f19TBjH8d05`. |
| `assignments` | 1 tarea de Carlos Ramírez (`profesor1@escuela.edu`) en `curso_matematicas_101`. Es la única pista objetiva de asignación. |

## Estado tras la aplicación parcial (2026-11-06)

Se aplicó el mapeo seguro de `scripts/migracion-p2.json`:

- `curso_matematicas_101` ahora pertenece a Carlos Ramírez
  (`profesor1@escuela.edu`).
- Los 2 recursos de Matemáticas tienen `uploadedBy` de Carlos.
- El recurso `Apuntes de Biología Celular` ahora apunta al curso real
  `SF1I4eve4f19TBjH8d05`.
- Las 2 inscripciones legacy de `uid_prueba_001` quedaron con
  `isDeleted: true`.

## Estado tras la migración completa (2026-11-14)

Se completó el mapeo y se aplicó con `--apply`:

| Curso | Profesor |
|---|---|
| Historia de España | Ana Gómez (`profesor2@escuela.edu`) |
| Lengua y Literatura | Miguel Ángel Osnaya (`profesor3@escuela.edu`) |
| Biología Celular | Carlos Ramírez (`profesor1@escuela.edu`) |
| Matemáticas 101 | Carlos Ramírez (`profesor1@escuela.edu`) |

Resultado:

- **15 inscripciones nuevas**; **16 activas** en total (Matemáticas 101: 8,
  Historia: 3, Lengua: 3, Biología: 2).
- Las **2 inscripciones legacy** de `uid_prueba_001` siguen con
  `isDeleted: true`.
- El recurso `Apuntes de Biología Celular` quedó con `uploadedBy` de Carlos.
- **0 referencias** a `uid_profesor_001` en cursos y recursos.
- `uid_prueba_001` **permanece en Firestore** con rol `"Alumno"`; la
  migración no modifica la colección `users`.

El dry-run posterior confirma **0 operaciones de escritura pendientes** con el
mapeo actual.

## Qué hace el script

`scripts/migrarDatosP2.js`:

- Reasigna cursos a profesores reales (`courses.profesorId`).
- Crea inscripciones reales en `enrollments`, sin duplicar las existentes.
- Corrige el `courseId` de recursos de biblioteca mal enlazados.
- Sincroniza `uploadedBy` de los recursos cuyo uploader es legacy/desconocido.
- Hace borrado lógico (`isDeleted: true`) de inscripciones cuyo usuario no
  existe, está eliminado o tiene un rol inválido.

**No elimina documentos** y **no se ejecuta por accidente**: por defecto solo
hace un dry-run. Para escribir hay que pasar `--apply`.

## Uso

1. Copiar el ejemplo:

   ```bash
   cp scripts/migracion-p2.example.json scripts/migracion-p2.json
   ```

2. Completar el mapeo real. Formato:

   ```json
   {
     "courses": {
       "curso_matematicas_101": "profesor1@escuela.edu"
     },
     "enrollments": [
       { "courseId": "curso_matematicas_101", "email": "alumno1@escuela.edu" }
     ],
     "libraryCourseFixes": [
       { "resourceId": "1mr3M7uzNMSH5xT3OHC5", "courseId": "SF1I4eve4f19TBjH8d05" }
     ],
     "syncLibraryUploaders": true,
     "removeLegacyEnrollments": true
   }
   ```

3. Revisar el plan sin escribir:

   ```bash
   node scripts/migrarDatosP2.js scripts/migracion-p2.json
   ```

4. Aplicar solo después de revisar el plan:

   ```bash
   node scripts/migrarDatosP2.js scripts/migracion-p2.json --apply
   ```

## Decisiones pendientes

La migración de cursos, inscripciones y biblioteca ya está aplicada. Para el
uso diario, las altas y bajas de alumnos se hacen con la API de inscripciones
(`docs/API_INSCRIPCIONES.md`); los scripts quedan como herramienta de
migración. Queda una sola decisión:

- Si se normaliza el rol de `uid_prueba_001` de `"Alumno"` a `"student"` o se
  deja como histórico. Cualquier cambio debe ser un `update` explícito; el
  script no elimina usuarios ni modifica la colección `users`.

El archivo `scripts/migracion-p2.example.json` sigue siendo una plantilla
mínima; el mapeo real aplicado está en `scripts/migracion-p2.json`.
