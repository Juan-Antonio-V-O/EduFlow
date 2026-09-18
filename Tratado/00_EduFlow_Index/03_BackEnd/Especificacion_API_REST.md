# 🔌 EduFlow — Especificación de Endpoints

#backend #api #frontend

## 🔒 Autenticación
- `POST /api/v1/auth/login` — Autenticación de usuarios.
- `POST /api/v1/auth/register` — Registro de cuentas.

## 📚 Gestor de Entregas
- `GET /api/v1/assignments` — Listar tareas pendientes del alumno.
- `POST /api/v1/assignments/:id/submit` — Subir archivo de entrega.
- `GET /api/v1/grades` — Consultar historial de calificaciones.

> **Nota para Frontend:** Los tokens JWT deben enviarse en el header `Authorization: Bearer <token>`.