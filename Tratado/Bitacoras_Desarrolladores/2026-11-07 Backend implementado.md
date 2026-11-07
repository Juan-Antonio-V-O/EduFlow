Relaciones: [[@BK2_Antonio]], [[00_Índice_Bitácoras]], [[Modelo_Firestore]], [[2026-11-07 Backend pendiente]].

# ✅ Backend implementado — estado al 7 de noviembre de 2026

**Área:** Backend  
**Estado:** ✅ Implementado y commiteado  
**Alcance:** P0 (autenticación y seguridad), P1 (tareas y entregas), P2 (biblioteca), cursos y perfil

## 🎯 Resumen

El backend ya cubre el flujo principal del campus: autenticación con JWT, tareas y entregas, calificaciones, biblioteca de recursos, cursos y perfil del usuario. Los módulos nuevos comparten el middleware de autenticación, el manejo global de errores y un formato de respuesta uniforme.

La lista original de pendientes quedó parcialmente desactualizada: el login **sí devuelve token**, el middleware **ya usa JWT** y las rutas de tareas, biblioteca, cursos y perfil **ya están protegidas**.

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
- `ALLOW_LEGACY_UPLOAD=true` se mantiene solo como transición para esa ruta mientras el frontend adopta el JWT; el resto de módulos ya lo exige.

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
- Los cursos antiguos sin profesor real siguen siendo visibles para no bloquear la migración.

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
- La migración parcial segura ya fue aplicada para Matemáticas 101, el recurso de Biología, dos uploaders y dos inscripciones legacy. El dry-run actual reporta 0 escrituras pendientes.

## ✅ Verificación realizada

- Cursos: 59 comprobaciones funcionales y 9 comprobaciones compactas de regresión.
- Perfil: 25 comprobaciones, incluyendo login con la contraseña nueva y rechazo de la anterior.
- Todos los datos temporales de prueba fueron eliminados.
- Los datos reales quedaron intactos: 7 usuarios, 4 cursos, 2 inscripciones legacy borradas lógicamente (0 activas), 3 recursos de biblioteca y 1 tarea.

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
