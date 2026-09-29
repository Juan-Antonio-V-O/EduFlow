Relaciones: [[Especificacion_API_REST]], [[@BK1_Miguel]], [[@BK2_Antonio]].

---
Antes de otorgar token de acceso, el #backend debe serguir la siguiente lógica:

```ini
[Inicio de Sesión: POST /api/v1/auth/login]
                 │
                 ▼
  1. ¿Existe el correo o matrícula en la BD?
        ├── NO ──► Retorna Error HTTP 401 ("Credenciales inválidas")
        │
       SÍ
                 ▼
  2. ¿La contraseña enviada coincide con la BD (comprobando el hash)?
        ├── NO ──► Retorna Error HTTP 401 ("Credenciales inválidas")
        │
       SÍ
                 ▼
  3. Evaluar la bandera `isFirstLogin`:
        ├── TRUE ─► Retorna HTTP 200 con { status: "REQUIRE_PASSWORD_CHANGE", userId }
        │
       FALSE
                 ▼
  4. Generar Token JWT (con id del usuario y rol)
        │
        └─────────► Retorna HTTP 200 con { status: "SUCCESS", token, user: { role, email } }
```

