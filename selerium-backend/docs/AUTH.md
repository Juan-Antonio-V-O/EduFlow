# Contrato de autenticación — Selerium Backend

Documento para el equipo de Frontend. No requiere cambios en el código del backend
para consumirlo, solo guardar el token y enviarlo en las peticiones protegidas.

## 1. Login

`POST /api/auth/login`

```json
{
  "identifier": "alumno2@escuela.edu",
  "password": "password123"
}
```

Respuesta exitosa:

```json
{
  "requiresActivation": false,
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "tokenType": "Bearer",
  "expiresIn": "8h",
  "data": {
    "status": "SUCCESS",
    "message": "Inicio de sesión exitoso.",
    "user": {
      "uid": "6srHNRY7NZVYanZtFIksVeaDgHr1",
      "name": "Alumno 2",
      "email": "alumno2@escuela.edu",
      "matricula": "A2024002",
      "role": "student"
    }
  }
}
```

- `token`: JWT firmado. Guardarlo (por ejemplo en `sessionStorage`).
- `expiresIn`: vigencia del token. Si una petición responde 401, hay que volver a iniciar sesión.

Si la cuenta requiere activación, la respuesta es la misma que antes
(`requiresActivation: true`) y **no incluye token**.

## 2. Enviar el token

En todas las rutas protegidas:

```
Authorization: Bearer <token>
```

## 3. Subir una entrega

`POST /api/tareas/entregar` — requiere rol `student`.

```js
const formData = new FormData();
formData.append('archivo', fileInput.files[0]);
formData.append('tareaId', 'ID_DE_LA_TAREA');

// NO enviar alumnoId: el backend lo toma del token.
// NO definir Content-Type: el navegador lo calcula con el boundary.

const response = await fetch('http://localhost:3000/api/tareas/entregar', {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
  },
  body: formData,
});

const result = await response.json();
```

Respuestas de error relevantes:

| Código | Significado |
|---|---|
| 401 | Falta el token, es inválido o expiró |
| 403 | El rol no tiene permiso (por ejemplo, un profesor subiendo una entrega) |
| 400 | Faltan datos o el tipo/tamaño de archivo no es válido |
| 413 | El archivo supera `MAX_FILE_SIZE_MB` |
| 502 | Falló el almacenamiento (FTP caído, timeout, permisos) |

## 4. Modo de transición (IMPORTANTE)

Mientras el frontend termina de integrar el token, el `.env` tiene:

```env
ALLOW_LEGACY_UPLOAD=true
```

Con ese valor, `POST /api/tareas/entregar` sigue aceptando peticiones sin token
y toma `alumnoId` del formulario (comportamiento anterior).

Cuando el frontend ya envíe `Authorization: Bearer <token>`, cambiar a:

```env
ALLOW_LEGACY_UPLOAD=false
```

y reiniciar el backend. A partir de ahí, sin token la ruta responde 401.

## 5. Roles

- `student`: puede subir entregas.
- `teacher`: no puede subir entregas; podrá crear tareas y calificar (P1).

Los roles se incluyen dentro del token, así que un cambio de rol en Firestore
se refleja hasta que el token expire o el usuario vuelva a iniciar sesión.

## 6. Siguiente módulo

Una vez guardado el token, el contrato de tareas, entregas y calificaciones
está en `docs/API_TAREAS.md`.

El contrato de la biblioteca de recursos está en `docs/API_BIBLIOTECA.md`.

El contrato de cursos está en `docs/API_CURSOS.md`.

El contrato del perfil y cambio de contraseña está en `docs/API_PERFIL.md`.
