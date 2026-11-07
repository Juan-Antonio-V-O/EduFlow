# API de perfil — Selerium Backend

Documento para el equipo de Frontend. Estos endpoints trabajan sobre el usuario
autenticado: el `uid` se toma siempre del JWT, nunca del body.

Header obligatorio:

```http
Authorization: Bearer <token>
```

El token se obtiene en `POST /api/auth/login` (ver `docs/AUTH.md`).

## Campos del perfil

| Campo | Tipo | Editable | Descripción |
|---|---|---|---|
| `uid` | string | No | UID del usuario en Firestore/Firebase Auth. |
| `name` | string | Sí | Nombre visible (máx. 150 caracteres). |
| `email` | string | No | Correo institucional usado para iniciar sesión. |
| `matricula` | string | No | Matrícula usada para iniciar sesión. |
| `role` | string | No | `student` o `teacher`. |
| `isActivated` | boolean | No | Indica si la cuenta ya completó la activación. |
| `createdAt` | string\|null | No | Fecha ISO 8601 de creación. |
| `updatedAt` | string\|null | No | Fecha ISO 8601 de la última modificación. |

El `passwordHash` **nunca** se devuelve en las respuestas.

## GET /api/auth/me

Devuelve el perfil público del usuario autenticado.

### Respuesta `200`

```json
{
  "success": true,
  "data": {
    "uid": "Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
    "name": "Luis Martínez",
    "email": "alumno1@escuela.edu",
    "matricula": "A2026001",
    "role": "student",
    "isActivated": true,
    "createdAt": "2026-11-05T18:00:00.000Z",
    "updatedAt": "2026-11-06T12:00:00.000Z"
  }
}
```

### Errores

| Código | HTTP | Cuándo |
|---|---|---|
| `UNAUTHORIZED` | 401 | No se envió token, es inválido o expiró. |
| `USER_NOT_FOUND` | 404 | El usuario del token ya no existe o está borrado lógicamente. |
| `FIRESTORE_UNAVAILABLE` | 503 | El servidor está en `MOCK_MODE`. |

## PATCH /api/auth/me

Actualiza el nombre visible. Por ahora es el único campo editable.

### Body

```json
{
  "name": "Luis A. Martínez"
}
```

### Respuesta `200`

```json
{
  "success": true,
  "message": "Perfil actualizado correctamente.",
  "data": {
    "uid": "Tpvrszn2gXb9qmKrZgWMr1OFI2R2",
    "name": "Luis A. Martínez",
    "email": "alumno1@escuela.edu",
    "matricula": "A2026001",
    "role": "student",
    "isActivated": true,
    "createdAt": "2026-11-05T18:00:00.000Z",
    "updatedAt": "2026-11-07T10:00:00.000Z"
  }
}
```

### Errores

| Código | HTTP | Cuándo |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Falta `name`, está vacío o supera 150 caracteres. |
| `PROFILE_FIELD_IMMUTABLE` | 400 | Se intentó cambiar `email`, `matricula`, `role`, `uid`, `id`, `passwordHash` o `isActivated`. |
| `UNAUTHORIZED` | 401 | Token ausente, inválido o expirado. |
| `USER_NOT_FOUND` | 404 | El usuario ya no existe. |

> El correo, la matrícula y el rol no se pueden cambiar desde este endpoint.
> Si un usuario necesita corregirlos, debe hacerlo un administrador o un script
> controlado.

## POST /api/auth/change-password

Cambia la contraseña del usuario autenticado. Exige la contraseña actual aunque
la petición ya tenga JWT.

### Body

```json
{
  "currentPassword": "Password123!",
  "newPassword": "NuevaPassword456!"
}
```

Requisitos de `newPassword`:

- Mínimo 8 caracteres.
- Máximo 128 caracteres.
- Debe ser diferente a la contraseña actual.

### Respuesta `200`

```json
{
  "success": true,
  "message": "Contraseña actualizada correctamente.",
  "data": {
    "changedAt": "2026-11-07T10:05:00.000Z"
  }
}
```

### Errores

| Código | HTTP | Cuándo |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Falta la contraseña actual o la nueva no cumple la longitud. |
| `INVALID_CURRENT_PASSWORD` | 400 | La contraseña actual no coincide. |
| `PASSWORD_UNCHANGED` | 400 | La nueva contraseña es igual a la actual. |
| `PASSWORD_NOT_SET` | 400 | La cuenta no tiene un hash de contraseña inicializado. |
| `ACCOUNT_NOT_ACTIVATED` | 403 | La cuenta aún no completó la activación. |
| `UNAUTHORIZED` | 401 | Token ausente, inválido o expirado. |
| `USER_NOT_FOUND` | 404 | El usuario ya no existe. |

## Notas importantes

- **El token actual sigue siendo válido después de cambiar la contraseña.**
  No se implementa invalidación global de sesiones; el token expira según
  `JWT_EXPIRES_IN`. Si el frontend quiere renovar los datos del usuario, puede
  volver a llamar a `GET /api/auth/me`.
- El login compara la contraseña contra el `passwordHash` de Firestore. Si
  Firebase Auth no tiene la cuenta o falla su actualización, el cambio de
  contraseña sigue funcionando para el login del backend.
- En `MOCK_MODE` estos endpoints responden `503 FIRESTORE_UNAVAILABLE`, igual
  que los módulos de tareas y biblioteca.
- No se devuelve ni se registra la contraseña en texto plano.
