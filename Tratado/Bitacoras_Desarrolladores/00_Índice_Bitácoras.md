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
| 2026-11-07 | Backend | Estado del backend: hecho y pendiente | 🟡 Documentado; migración pendiente | [[2026-11-07 Backend implementado]] · [[2026-11-07 Backend pendiente]] |

## 🗃️ Notas anteriores

- [[Creación del Login BackEnd]] — primera versión del login y detección de rol por matrícula.
- [[Creación de Activación de Cuenta]] — flujo de primer inicio y activación (16-oct-2026).
- [[Bitácora de Desarrollo (Ejemplo)]] — plantilla para nuevas entradas.
- [[Ideas futuras]] — ideas sueltas del equipo.

> Las notas de octubre se conservan como historial. Para el contrato vigente de autenticación consulta `selerium-backend/docs/AUTH.md`; el código actual usa los roles `student` y `teacher`.

## 📌 Estado actual

- **Frontend:** estructura por roles creada; solo Alumnos tiene páginas. Login y registro ya llaman al backend, pero el resto de vistas siguen siendo estáticas.
- **Backend:** autenticación JWT, tareas, entregas, calificaciones, biblioteca, cursos y perfil. Almacenamiento local/FTP; S3 queda para el despliegue.
- **Migración pendiente:** 3 cursos siguen con `uid_profesor_001` y no hay inscripciones activas de alumnos. Ver [[2026-11-07 Backend pendiente]].
- **Integración pendiente:** el login recibe un JWT, pero el frontend aún no lo guarda ni lo envía en `Authorization`; por eso `ALLOW_LEGACY_UPLOAD=true` sigue activo en el `.env` local.
- **Roles:** el backend solo acepta `student` y `teacher`; coordinadores aún no están implementados.

## 📚 Contratos y referencias

- `selerium-backend/docs/AUTH.md` — login, JWT y activación.
- `selerium-backend/docs/API_TAREAS.md` — tareas, entregas y calificaciones.
- `selerium-backend/docs/API_BIBLIOTECA.md` — biblioteca de recursos.
- `selerium-backend/docs/API_CURSOS.md` — cursos y permisos.
- `selerium-backend/docs/API_PERFIL.md` — perfil y cambio de contraseña.
- `selerium-backend/.env.example` — variables de entorno y valores por defecto.
- `Tratado/00_EduFlow_Index/` — documentación general del proyecto.

## 🧭 Convención para nuevas notas

- Nombre: `AAAA-MM-DD Título breve.md`.
- Incluir: objetivo, cambios, archivos, verificación y pendientes.
- Enlazar la nota desde este índice y desde las relaciones del proyecto.
