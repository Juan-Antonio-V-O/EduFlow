# P5 — Calidad del backend

**Fecha:** 15 de noviembre de 2026  
**Área:** Backend  
**Estado:** ✅ Cerrado

## Objetivo

Cerrar los seis frentes de calidad de P5: tests automatizados, contrato
OpenAPI/Postman, validación de entrada, logger estructurado, modelo de usuario y
README de arranque.

## 1. Tests automatizados

Se usa el runner nativo `node:test` con `node:assert/strict` y `fetch` de Node.
No se añadieron Jest, Supertest, Mocha ni dependencias de mocking.

```bash
cd selerium-backend
npm test
```

La suite:

- configura `MOCK_MODE=true`, `STORAGE_DRIVER=local` y una carpeta temporal;
- usa un `JWT_SECRET` y un `FILES_SIGNING_SECRET` exclusivos;
- silencia los logs con `LOG_LEVEL=error`;
- arranca la app en un puerto efímero por archivo de test;
- no toca Firestore, FTP ni el storage de desarrollo.

Cobertura actual:

| Área | Casos |
|---|---|
| Modelo de usuario y serialización | Roles, normalización, límites, `passwordHash` oculto. |
| Logger | Niveles, formato texto/JSON y errores. |
| Auth HTTP | Registro, duplicados, login, activación, JWT inválido y permisos. |
| Validación HTTP | Cursos, inscripciones, tareas, entregas, calificaciones y biblioteca. |
| Subidas | Rechazo de contenido falso antes de guardar. |
| URLs firmadas | Firma válida, alterada, expirada, ruta peligrosa y `/files`. |
| Contenido | Magic bytes de PDF, PNG y texto; extensión/MIME incorrectos. |

Resultado de la última ejecución: **49/49 tests correctos**.

## 2. OpenAPI y Postman

El contrato vive en `selerium-backend/docs/openapi.yaml` (OpenAPI 3.1.0):

- 20 rutas y 30 operaciones.
- Autenticación Bearer JWT.
- Esquemas de cursos, inscripciones, tareas, entregas, calificaciones,
  biblioteca, perfil y archivos.
- Cuerpos JSON y `multipart/form-data`.
- Respuestas de error reutilizables (`UNAUTHORIZED`, `FORBIDDEN`,
  `VALIDATION_ERROR`, `FIRESTORE_UNAVAILABLE`, `INVALID_FILE_CONTENT`, etc.).
- Parámetros `exp` y `sig` de las URLs firmadas.

Validación realizada con Redocly CLI: **sin errores**. Queda un aviso
informativo: el servidor literal `http://localhost:3000`, intencionado para
desarrollo local.

Postman puede importar el archivo directamente (**Import → File**) y usar el
token devuelto por `POST /api/auth/login`.

## 3. Validación de entrada

Se añadió `zod@4.6.7` y una capa común en `src/validators/`:

- `zod.js` configura los mensajes en español.
- `validate.middleware.js` expone `validarBody(esquema)` y devuelve
  `400 VALIDATION_ERROR` con `details: [{ field, message }]`.
- Los esquemas usan `.passthrough()` para no borrar campos extra; las reglas de
  negocio siguen en los servicios.

Rutas conectadas:

- `POST /api/auth/register`, `/login`, `/activate`.
- `PATCH /api/auth/me`, `POST /api/auth/change-password`.
- `POST/PATCH /api/cursos` y `POST /api/cursos/:id/alumnos`.
- `POST/PATCH /api/tareas` y `POST /api/tareas/entregar`.
- `PATCH /api/entregas/:id/calificar`.
- `POST /api/biblioteca`.

En las rutas con archivo, la validación de forma se ejecuta **después** de
Multer y de la validación del contenido real.

## 4. Logger

`src/utils/logger.js` sustituye los `console.*` de servicios y controladores:

- Niveles `debug`, `info`, `warn` y `error`.
- `LOG_LEVEL` controla el mínimo visible.
- `LOG_FORMAT=text` produce una línea legible; `json` produce una línea JSON.
- Los errores se serializan sin lanzar por referencias circulares.
- El stack solo se incluye en nivel `debug`.

## 5. Modelo de usuario

`src/models/user.model.js` centraliza:

- roles permitidos (`student`, `teacher`);
- normalización de nombre, correo y matrícula;
- longitudes de contraseña y campos;
- campos públicos e inmutables;
- serialización sin `passwordHash`.

`auth.service.js` y `perfil.service.js` ya lo usan. Además, los errores de auth
ahora son uniformes: `{ success: false, message, code }`, con `401` para
credenciales inválidas y `409` para registros duplicados o cuentas ya activadas.

## 6. README

El README raíz explica:

- estructura del repositorio;
- instalación y variables de entorno;
- arranque del backend y del frontend;
- comandos de test;
- importación de OpenAPI en Postman;
- almacenamiento local/FTPS y URLs firmadas;
- notas de seguridad.

## Verificación

```bash
cd selerium-backend
npm test
node --check src/app.js
node --check index.js
git diff --check
```

- `npm test`: **49/49**.
- OpenAPI: válido según Redocly.
- La app arranca desde `src/app.js`; `index.js` solo escucha y cierra.

## Pendientes fuera de P5

- Limpieza de archivos huérfanos y respaldos.
- Certificado FTPS real y `FTP_TLS_STRICT=true` en producción.
- Conexión de las vistas estáticas del frontend.
- Normalización opcional de `uid_prueba_001` (sin borrar el documento).

## Relacionado

- `selerium-backend/docs/openapi.yaml`
- `selerium-backend/docs/ARCHIVOS.md`
- `selerium-backend/docs/FTPS.md`
- `README.md`
- `Tratado/Bitacoras_Desarrolladores/2026-11-07 Backend pendiente.md`
