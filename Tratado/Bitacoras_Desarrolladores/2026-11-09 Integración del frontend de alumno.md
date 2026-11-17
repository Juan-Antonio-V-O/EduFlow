Relaciones: [[@BK2_Antonio]], [[00_Índice_Bitácoras]], [[2026-11-07 Backend implementado]], [[2026-11-07 Backend pendiente]].

# 🔌 Integración del frontend de alumno — 9 de noviembre de 2026

**Área:** Frontend  
**Estado:** ✅ Implementado y probado de extremo a extremo  
**Alcance:** autenticación con JWT, clases y tareas del rol alumno  
**Commit:** `8edbebc` — `feat(frontend): conectar autenticación, clases y tareas al backend`

## 🎯 Objetivo

Dejar de usar datos hardcodeados en las primeras vistas del alumno y consumir la API real sin introducir un bundler. Se conservó HTML, CSS y JavaScript clásicos.

## 🔐 Sesión y cliente HTTP

- `src/services/session.js` centraliza el token y el usuario en `sessionStorage`.
- `src/services/api.js` es el único cliente HTTP:
  - Adjunta `Authorization: Bearer <token>`.
  - Soporta JSON y `FormData`.
  - Normaliza errores `{ success, message, code }`.
  - Ante `401`, limpia la sesión y regresa al login.
- `src/js/shared/ui.js` reúne formato de fechas, iniciales y escape de HTML.
- `src/js/auth-guard.js` valida el token con `GET /api/auth/me`, pinta el perfil real, maneja el logout y exige el rol correcto según la carpeta (`Alumnos` o `Profesores`).

## 🔑 Login

- `src/js/login.js` ahora guarda el token y el usuario con `SeleriumSession.saveSession`.
- Redirige a `Templates/Alumnos/inicio.html` o `Templates/Profesores/inicio.html` según `user.role`.
- Si el backend no devuelve token o el rol no es válido, limpia la sesión y muestra el error.

## 📚 Clases

- `Templates/Alumnos/clases.html` y `src/js/Alumnos/clases.js` consumen `GET /api/cursos`.
- Se eliminaron las tarjetas hardcodeadas; se generan con `name`, `description` y `teacherName`.
- Favoritas y filtros funcionan en memoria, con estados vacíos y de error.
- La tarjeta de tutoría se oculta cuando el filtro de favoritas no tiene resultados.

## 📝 Tareas y entregas

- `Templates/Alumnos/tareas.html` y `src/js/Alumnos/tareas.js` consumen:
  - `GET /api/tareas`
  - `GET /api/tareas/:id`
  - `GET /api/tareas/:id/mi-entrega`
  - `POST /api/tareas/entregar` con `FormData`
- Se muestran estadísticas, estados, detalle, entrega actual, calificación y feedback.
- La reentrega pide confirmación y reemplaza el archivo.
- El navegador valida el límite de **10 MB** antes de subir, alineado con el backend.
- La regla `.detail [hidden] { display: none !important; }` evita que el detalle muestre bloques ocultos.

## 👨‍🏫 Portal docente

- Se creó `Templates/Profesores/inicio.html` con su estilo en `src/assets/styles/Profesores/inicio.css`.
- Es una landing mínima que evita el 404 después del login docente.
- La guarda redirige a cada usuario a su portal si intenta abrir la carpeta del otro rol.

## 🧪 Verificación realizada

Se sirvió el frontend por HTTP y se usó Firefox headless con Selenium.

| Prueba | Resultado |
|---|---|
| Login real y redirección por rol | ✅ |
| Token y usuario en `sessionStorage` | ✅ |
| Perfil real en el encabezado | ✅ |
| `GET /api/auth/me` | ✅ |
| Clases muestra Matemáticas 101 | ✅ |
| Favoritas: estado vacío y clase marcada | ✅ |
| Tareas muestra “Ensayo sobre Álgebra Lineal” | ✅ |
| Detalle de tarea | ✅ |
| Entrega PDF multipart | ✅ |
| Reentrega | ✅ |
| Rechazo de archivo mayor a 10 MB en el navegador | ✅ |
| Subida FTP y descarga por `/files` | ✅ |
| Logout limpia la sesión | ✅ |
| Guarda expulsa sin token | ✅ |
| Profesor y alumno son devueltos a su portal | ✅ |

Resultado: **18/18 pruebas del flujo de alumno** y verificación adicional de redirección por rol.

## 🗃️ Datos de prueba

- Se creó la inscripción de Luis Martínez (`alumno1@escuela.edu`) en Matemáticas 101: `VIArQjhfq7elvjE1KDlh`.
- El hash de contraseña guardado no coincidía con la contraseña documentada. Se restableció `Password123!` para esa cuenta de prueba.
- Las entregas de prueba se eliminaron de Firestore y del almacenamiento local al terminar; solo queda la inscripción.
- El archivo de prueba subido desde la interfaz se migró a `/srv/ftp/selerium/tareas/...` y su descarga por `/files` respondió `200` (desde el 14-nov `/files` exige URL firmada).
- El profesor de prueba se usó temporalmente para validar el portal docente y sus datos originales se restauraron.

## 🚧 Pendientes

- Conectar `inicio`, `calificaciones` y `biblioteca` del alumno.
- Implementar las vistas del profesor.
- ✅ Retirado `ALLOW_LEGACY_UPLOAD` del `.env` local el 14-nov; el frontend envía el JWT.
- `horario`, `calendario` y `comunicacion` siguen siendo vistas estáticas.

## 📁 Archivos clave

| Archivo | Función |
|---|---|
| `selerium-frontend/src/services/session.js` | Persistencia de token y usuario. |
| `selerium-frontend/src/services/api.js` | Cliente HTTP y errores. |
| `selerium-frontend/src/js/auth-guard.js` | Protección, perfil, logout y rol. |
| `selerium-frontend/src/js/login.js` | Login real y redirección por rol. |
| `selerium-frontend/src/js/Alumnos/clases.js` | Listado de cursos. |
| `selerium-frontend/src/js/Alumnos/tareas.js` | Listado, detalle y entrega. |
| `selerium-frontend/Templates/Profesores/inicio.html` | Landing mínima docente. |

## 🔗 Trabajo posterior relacionado

- [[2026-11-16 Adaptación móvil del frontend]] — navegación móvil, drawer y adaptación responsive de las vistas.
