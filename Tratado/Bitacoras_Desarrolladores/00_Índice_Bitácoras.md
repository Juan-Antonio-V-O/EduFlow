Relaciones: [[@BK2_Antonio]], [[Backlog]], [[Sprint_01]], [[Arquitectura_FE]], [[Arquitectura_BE]].

# 🗂️ Índice de Bitácoras de Desarrollo

Bitácora cronológica del proyecto **Selerium (EduFlow)**. Cada nota resume qué cambió, por qué, los archivos clave, cómo se verificó y qué queda pendiente. Los contratos técnicos completos viven en `selerium-backend/docs/`.

## 📅 Cambios recientes

| Fecha | Área | Cambio | Estado | Nota |
|---|---|---|---|---|
| 2026-11-05 | Frontend | Reorganización por roles y corrección de rutas | ✅ Completado | [[2026-11-05 Reorganización del frontend por roles]] |
| 2026-11-05 | Backend | APIs P1: JWT, tareas, entregas y calificaciones | ✅ Implementado; integración frontend pendiente | [[2026-11-05 APIs P1 del backend]] |
| 2026-11-06 | Backend | API de biblioteca de recursos | ✅ Completado (`f1a186d`) | [[2026-11-06 API de biblioteca]] |
| 2026-11-07 | Backend | API de cursos | ✅ Completado (`b592396`) | [[2026-11-07 Backend implementado]] |
| 2026-11-07 | Backend | Perfil y cambio de contraseña | ✅ Completado (`fb85e2c`) | [[2026-11-07 Backend implementado]] |
| 2026-11-07 | Backend | Estado del backend: hecho y pendiente | 🟡 Documentado; migración, FTPS y P5 completados | [[2026-11-07 Backend implementado]] · [[2026-11-07 Backend pendiente]] |
| 2026-11-09 | Frontend | Integración de auth, clases y tareas del alumno | ✅ Completado (`8edbebc`) | [[2026-11-09 Integración del frontend de alumno]] |
| 2026-11-10 | Backend / Infra | Verificación FTP y migración de una entrega real | ✅ Completado | [[2026-11-10 Almacenamiento FTP verificado]] |
| 2026-11-14 | Backend | Migración de datos, retiro del flag legacy y protección de `/files` con URLs firmadas | ✅ Aplicado | [[2026-11-07 Backend pendiente]] |
| 2026-11-15 | Backend | Validación del contenido real de las subidas (magic bytes, extensión y OOXML) | ✅ Implementado | [[2026-11-07 Backend implementado]] · `docs/ARCHIVOS.md` |
| 2026-11-15 | Backend | API de inscripciones por curso (listar, inscribir y desinscribir) | ✅ Implementado | [[2026-11-07 Backend implementado]] · `docs/API_INSCRIPCIONES.md` |
| 2026-11-15 | Backend / Infra | FTPS local activo: certificado, TLS en vsftpd y prueba API 32/32 | ✅ Verificado | [[2026-11-10 Almacenamiento FTP verificado]] · `docs/FTPS.md` |
| 2026-11-15 | Backend | P5 calidad cerrado: suite 49/49, OpenAPI, zod, logger, modelo de usuario y README | ✅ Completado | `docs/P5_CALIDAD.md` · `docs/openapi.yaml` · `README.md` |
| 2026-11-16 | Frontend | Adaptación móvil: drawer, topbar compacto, tablas desplazables y 8 vistas del alumno + portal docente | ✅ Completado (`47c80a0`) | [[2026-11-16 Adaptación móvil del frontend]] |

## 🗃️ Notas anteriores

- [[Creación del Login BackEnd]] — primera versión del login y detección de rol por matrícula.
- [[Creación de Activación de Cuenta]] — flujo de primer inicio y activación (16-oct-2026).
- [[Bitácora de Desarrollo (Ejemplo)]] — plantilla para nuevas entradas.
- [[Ideas futuras]] — ideas sueltas del equipo.

> Las notas de octubre se conservan como historial. Para el contrato vigente de autenticación consulta `selerium-backend/docs/AUTH.md`; el código actual usa los roles `student` y `teacher`.

## 📌 Estado actual

- **Frontend:** login, clases y tareas del alumno ya consumen la API real. Inicio, calificaciones y biblioteca siguen siendo vistas estáticas. El portal docente tiene una landing mínima.
- **Frontend móvil (16-nov):** el menú lateral compartido se convierte en drawer en `<=900px` o con altura `<=520px`; logout fijo, foco atrapado y tablas con scroll horizontal. Ver [[2026-11-16 Adaptación móvil del frontend]].
- **Backend:** autenticación JWT, tareas, entregas, calificaciones, biblioteca, cursos, inscripciones y perfil. Almacenamiento local/FTP/FTPS; el driver FTP quedó verificado con una entrega real el 10-nov y FTPS quedó activo y probado el 15-nov. Datos migrados a Firestore el 14-nov y subidas con validación de contenido real desde el 15-nov. P5 (calidad) cerrado el 15-nov con 49/49 tests y contrato OpenAPI. S3 queda para el despliegue.
- **Infra local:** `ftp-server.sh` enciende y apaga FTP/FTPS y backend juntos; vsftpd exige AUTH TLS y `configurar-ftps.sh` genera el certificado. Al terminar la jornada ambos quedan detenidos.
- **Migración completada (14-nov):** los 4 cursos tienen profesor real y hay 16 inscripciones activas. `uid_profesor_001` ya no se usa en cursos ni recursos; solo queda el rol `"Alumno"` del seed `uid_prueba_001`. Ver [[2026-11-07 Backend pendiente]].
- **Integración:** el frontend guarda el JWT y lo envía en `Authorization: Bearer <token>`. El flag legacy fue retirado y `/files` exige URLs firmadas temporales (`docs/ARCHIVOS.md`).
- **Subidas (15-nov):** se valida MIME declarado, extensión y firma real; un archivo que no coincide se rechaza con `400 INVALID_FILE_CONTENT` antes de guardarse.
- **Inscripciones (15-nov):** el profesor dueño puede listar, inscribir y desinscribir alumnos desde `GET/POST/DELETE /api/cursos/:id/alumnos` sin usar scripts (`docs/API_INSCRIPCIONES.md`).
- **FTPS (15-nov):** vsftpd exige TLS 1.2/1.3, el backend usa `FTP_SECURE=true` y la prueba de extremo a extremo pasó **32/32** (subida, descarga firmada, bloqueo sin firma y limpieza). En producción falta certificado real y `FTP_TLS_STRICT=true` (`docs/FTPS.md`).
- **Contratos:** `docs/openapi.yaml` (fuente única), `docs/API_CURSOS.md`, `docs/API_INSCRIPCIONES.md`, `docs/API_TAREAS.md`, `docs/API_BIBLIOTECA.md`, `docs/ARCHIVOS.md` y `docs/AUTH.md`.
- **Calidad (15-nov):** `npm test` ejecuta la suite nativa con **49/49**; logger configurable, validación zod y modelo de usuario centralizado (`docs/P5_CALIDAD.md`).
- **Roles:** el backend solo acepta `student` y `teacher`; coordinadores aún no están implementados.

## 📚 Contratos y referencias

- `selerium-backend/docs/AUTH.md` — login, JWT y activación.
- `selerium-backend/docs/API_TAREAS.md` — tareas, entregas y calificaciones.
- `selerium-backend/docs/API_BIBLIOTECA.md` — biblioteca de recursos.
- `selerium-backend/docs/API_CURSOS.md` — cursos y permisos.
- `selerium-backend/docs/API_INSCRIPCIONES.md` — inscripciones por curso.
- `selerium-backend/docs/API_PERFIL.md` — perfil y cambio de contraseña.
- `selerium-backend/docs/ARCHIVOS.md` — URLs firmadas y validación de subidas.
- `selerium-backend/docs/FTPS.md` — certificado, vsftpd y operación de FTPS.
- `selerium-backend/docs/P5_CALIDAD.md` — tests, OpenAPI, validación, logger y README.
- `selerium-backend/docs/openapi.yaml` — contrato OpenAPI 3.1 para Postman.
- `README.md` — arranque del backend, variables y frontend.
- `selerium-backend/.env.example` — variables de entorno y valores por defecto.
- `Tratado/00_EduFlow_Index/` — documentación general del proyecto.

## 🧭 Convención para nuevas notas

- Nombre: `AAAA-MM-DD Título breve.md`.
- Incluir: objetivo, cambios, archivos, verificación y pendientes.
- Enlazar la nota desde este índice y desde las relaciones del proyecto.
