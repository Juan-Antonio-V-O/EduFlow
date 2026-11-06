# Migración de datos P2 — cursos, inscripciones y biblioteca

Este documento explica cómo pasar los datos de prueba originales a las cuentas
reales sin romper P1/P2.

## Estado detectado (auditoría de solo lectura)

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

Pendiente de decisión:

- Historia de España, Lengua y Literatura y Biología Celular siguen con
  `profesorId: "uid_profesor_001"`.
- No hay inscripciones activas de alumnos reales.
- El recurso de Biología conserva `uploadedBy: "uid_profesor_001"` hasta que
  Biología tenga un profesor real. Al reejecutar la migración con
  `syncLibraryUploaders: true`, el uploader se sincronizará.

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

El script no adivina relaciones que no existen en los datos. Antes de aplicar
hay que decidir:

- Qué profesor imparte **Historia de España**, **Lengua y Literatura** y
  **Biología Celular**. Matemáticas 101 se puede asignar a Carlos Ramírez
  porque ya tiene una tarea en ese curso.
- Qué alumnos reales se inscriben en cada curso.
- Si se quiere conservar o borrar lógicamente al usuario legacy
  `uid_prueba_001`.

El archivo `scripts/migracion-p2.example.json` solo propone la asignación de
Matemáticas 101 y la corrección del recurso de Biología; **no debe ejecutarse
con `--apply` sin completar y revisar el mapeo**.
