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

- **Para Iniciar Sesión (`POST /api/auth/login`):**
    
    - **Lo que JS envía a Java:**
```json
{
  "identificador": "202601928",
  "password": "ContrasenaComodin123"
}
```

 - **Lo que Java responde si es Primer Inicio:**
```json
{
  "success": true,
  "requiresPasswordChange": true,
  "userId": "usr_987654321",
  "role": "ALUMNO"
}
```

- **Lo que Java responde si NO es primer inicio (Inicio normal):**
```json
{
  "success": true,
  "requiresPasswordChange": false,
  "token": "eyJhbGciOi...",
  "role": "ALUMNO"
}
```

- **Para Cambiar Contraseña Obligatoria (`POST /api/auth/change-password`):**
    
    - **Lo que JS envía a Java:**
```json
{
  "userId": "usr_987654321",
  "oldPassword": "ContrasenaComodin123",
  "newPassword": "MiNuevaContrasenaSegura2026!"
}
```

