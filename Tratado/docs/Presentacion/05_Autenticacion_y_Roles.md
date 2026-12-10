# 05 · Autenticación y roles

> **Idea central:** Selerium usa login propio con correo o matrícula, contraseña verificada con bcrypt y sesión con JWT. El rol se valida en la ruta y se vuelve a validar en el servicio junto con la propiedad del recurso y la inscripción del alumno.

---

## 1. Piezas de la autenticación

| Pieza | Dónde vive | Función |
|---|---|---|
| Modelo de usuario | `src/models/user.model.js` | Roles, normalización, longitudes, serialización pública. |
| Validación de entrada | `src/validators/auth.validators.js` | Zod: email, matrícula, contraseña, perfil. |
| Servicio de auth | `src/services/auth.service.js` | Registro, login, activación, usuarios mock. |
| Servicio de token | `src/services/token.service.js` | Firmar y verificar JWT. |
| Servicio de perfil | `src/services/perfil.service.js` | `/me`, cambiar nombre, cambiar contraseña. |
| Middleware | `src/middlewares/auth.middlewares.js` | Extraer token, verificar, exigir rol. |
| Rutas | `src/routes/auth.routes.js` | URLs, rate limit, validación, protección. |
| Configuración | `src/config/auth.config.js` | Secreto, expiración, emisor, rate limit. |
| Sesión del frontend | `src/services/session.js` | Guardar/limpiar token y usuario. |
| Guard del frontend | `src/js/auth-guard.js` | Validar `/me`, proteger carpetas, logout. |

---

## 2. Roles permitidos

```js
const ROLES = Object.freeze({
  STUDENT: 'student',
  TEACHER: 'teacher',
});
```

- **No** hay `admin`, `coordinator`, `parent` ni `guest`.
- El rol se guarda en Firestore (`users.role`) y se incluye en el JWT.
- La matrícula debe iniciar con `A` (alumno) o `P` (profesor).
- Cualquier otro rol se rechaza con `400` al registrar y `403` al iniciar sesión.

> Si el profesor pregunta por coordinación: el modelo actual es de dos roles. Añadir coordinación implica definir permisos, rutas y pantallas; no existe hoy.

---

## 3. Registro vs activación (no son lo mismo)

### Registro

`POST /api/auth/register`

- Crea el usuario en Firebase Auth (si puede) y en Firestore.
- Guarda `passwordHash` con bcrypt.
- Marca `isActivated: true` inmediatamente.
- **No devuelve token**; el usuario debe iniciar sesión después.
- Es público y acepta `role: "student"` o `role: "teacher"`.

**Uso real en el frontend:** ninguno. La pantalla `Templates/registro.html` **no** es un formulario de alta libre; es activación.

### Activación

`POST /api/auth/activate`

- Se usa cuando una cuenta ya existe con `isActivated: false` (por ejemplo, creada por la institución o por un script).
- El primer login no devuelve token: devuelve `requiresActivation: true` y un `userId`.
- El frontend guarda `activationUserId` y `activationEmail` en `sessionStorage` y lleva a `registro.html`.
- El usuario define su nueva contraseña.
- El backend hashea la nueva contraseña, actualiza Firebase Auth si puede y marca `isActivated: true` con `activatedAt`.
- Después ya puede iniciar sesión normalmente.

```mermaid
sequenceDiagram
    participant U as Usuario
    participant F as Frontend
    participant A as API
    participant D as Firestore
    U->>F: Login con correo/matrícula
    F->>A: POST /api/auth/login
    A->>D: Busca usuario
    D-->>A: isActivated=false
    A-->>F: 200 requiresActivation=true + userId
    F->>F: Guarda activationUserId
    F->>U: Muestra registro.html
    U->>F: Nueva contraseña
    F->>A: POST /api/auth/activate {userId,newPassword}
    A->>A: bcrypt.hash(newPassword)
    A->>D: passwordHash + isActivated=true
    A-->>F: 200 ACTIVATED
    F->>U: Vuelve al login
```

### Matiz de seguridad importante

En la rama de activación, el backend comprueba `isActivated` **antes** de verificar la contraseña con bcrypt. Es decir, una cuenta sin activar devuelve su `userId` a quien conozca el correo o la matrícula, sin validar la contraseña actual. Por eso la activación **no** debe considerarse un mecanismo de autenticación fuerte: cualquiera que conozca el identificador de una cuenta pendiente podría fijar su contraseña.

La mejora de la siguiente fase es generar un **token de activación temporal, firmado y de un solo uso**, enviado por un canal confiable (correo institucional o administración), y exigirlo en `POST /api/auth/activate`.

### Diferencia clave para la presentación

> "El registro público existe en la API, pero el flujo que usamos en la interfaz es activación de cuentas previamente creadas. No cualquier persona se da de alta desde la pantalla de login."

---

## 4. Login paso a paso

```mermaid
sequenceDiagram
    participant N as Navegador
    participant R as Ruta /login
    participant S as auth.service
    participant F as Firestore
    participant T as token.service
    N->>R: POST {identifier, password}
    R->>R: rate limit + Zod
    R->>S: loginService(identifier, password)
    S->>F: where email == lower(identifier)
    alt No contiene @
        S->>F: where matricula == upper(identifier)
    end
    F-->>S: user document
    S->>S: esRolPermitido(role)
    alt isActivated=false
        S-->>N: REQUIERES_ACTIVACION (sin token)
    else Activado
        S->>S: bcrypt.compare(password, passwordHash)
        alt Incorrecta
            S-->>N: 401 INVALID_CREDENTIALS
        else Correcta
            S->>T: generarToken(user)
            T-->>S: JWT HS256 8h
            S-->>N: 200 {token, tokenType, expiresIn, data.user}
        end
    end
```

### Reglas

- El identificador puede ser correo o matrícula.
- Correo: se compara en minúsculas.
- Matrícula: se compara en mayúsculas.
- Si el usuario no existe: `401 INVALID_CREDENTIALS`.
- Si el rol no está permitido: `403 FORBIDDEN`.
- Si la cuenta no está activada: `200` con `requiresActivation: true`.
- Si la contraseña no coincide: `401 INVALID_CREDENTIALS`.
- Si todo está bien: JWT y datos públicos del usuario.
- Rate limit: 20 intentos fallidos por 15 minutos por IP; los exitosos no cuentan.

> **No ejecutes 20 intentos fallidos justo antes de la demo.** El rate limit puede bloquear la IP y arruinar la presentación. Si necesitas probarlo, usa un backend aparte y reinícialo después.

---

## 5. JWT en detalle

### Estructura

Un JWT tiene tres partes separadas por puntos:

```
header.payload.signature
```

**Header**

```json
{
  "alg": "HS256",
  "typ": "JWT"
}
```

**Payload**

```json
{
  "uid": "6srHNRY7NZVYanZtFIksVeaDgHr1",
  "role": "student",
  "email": "alumno2@escuela.edu",
  "name": "Alumno 2",
  "matricula": "A2024002",
  "iat": 1794740000,
  "exp": 1794768800,
  "iss": "selerium-backend",
  "sub": "6srHNRY7NZVYanZtFIksVeaDgHr1"
}
```

**Firma**

HMAC-SHA256 de `header.payload` usando `JWT_SECRET`.

### Configuración

| Parámetro | Valor |
|---|---|
| Algoritmo | HS256 |
| Secreto | `JWT_SECRET` (mínimo 32 caracteres) |
| Expiración | `JWT_EXPIRES_IN` (8 h por defecto) |
| Emisor | `selerium-backend` |
| Subject | UID del usuario |
| Transporte | `Authorization: Bearer <token>` |

### Verificación

`verificarToken` usa `jwt.verify` con el secreto y el emisor. Si la firma es inválida, el token expiró o el emisor no coincide, lanza error y el middleware responde:

```json
{
  "success": false,
  "message": "Tu sesión expiró. Inicia sesión nuevamente.",
  "code": "UNAUTHORIZED"
}
```

o

```json
{
  "success": false,
  "message": "Token inválido.",
  "code": "UNAUTHORIZED"
}
```

### Lo que el JWT **no** hace

- No revoca sesiones: un token válido sigue funcionando hasta expirar.
- No refresca automáticamente: al expirar hay que volver a iniciar sesión.
- No consulta Firestore en cada petición: el rol viene del token y puede quedar desactualizado hasta 8 h.
- No debe viajar en URLs: para archivos se usa una URL firmada independiente.

---

## 6. Contraseñas y bcrypt

- Se usa `bcryptjs` con `genSalt(10)` y `hash`.
- Nunca se guarda la contraseña en texto plano.
- `passwordHash` nunca se serializa al cliente.
- En el login se usa `bcrypt.compare`.
- En activación y cambio de contraseña se genera un hash nuevo.
- En cambio de contraseña se verifica primero la actual y se rechaza que la nueva sea igual.
- Firestore es la fuente de verdad del login; Firebase Auth se actualiza "best effort". Si Firebase Auth falla, el login por Firestore sigue funcionando.

### Longitudes

| Regla | Backend | Frontend de activación |
|---|---|---|
| Mínimo | 8 | 8 |
| Máximo | 128 | 16 |
| Mayúscula | No exigida | Sí |
| Minúscula | No exigida | Sí |
| Número | No exigido | Sí |
| Especial | No exigido | Sí |

> El frontend es más estricto que el backend. Si el profesor pregunta, es una decisión de UX/seguridad de la interfaz; el backend acepta cualquier contraseña de 8 a 128 caracteres.

---

## 7. Middleware de autenticación y autorización

### `verifyTokenAndRole(allowedRoles)`

1. Lee `Authorization`.
2. Exige formato `Bearer <token>`.
3. Si no hay token → `401 UNAUTHORIZED`.
4. Verifica firma, emisor y expiración.
5. Construye `req.user`:

```js
req.user = {
  uid: payload.uid || payload.sub,
  role: payload.role,
  email: payload.email,
  name: payload.name,
  matricula: payload.matricula,
};
```

6. Si `allowedRoles` no está vacío y el rol no está incluido → `403 FORBIDDEN`.
7. Si todo pasa → `next()`.

### `requireRole(...roles)`

Variante para rutas que ya validaron el token antes. Comprueba `req.user.role` y responde `403`.

### `verifyToken`

Es `verifyTokenAndRole([])`: exige token, pero acepta cualquier rol autenticado.

---

## 8. Separación de roles: tres capas

```mermaid
flowchart TD
    A[Frontend] -->|1. Oculta/muestra y redirige| B[UX]
    B --> C[API]
    C -->|2. verifyTokenAndRole| D[Ruta]
    D -->|3. Propiedad / inscripción| E[Servicio]
    E --> F[(Firestore)]
```

### Capa 1: frontend (experiencia)

- `login.js` redirige a `Templates/Alumnos` o `Templates/Profesores` según el rol.
- `auth-guard.js` revisa la carpeta y expulsa al rol incorrecto.
- `sidebar.js` muestra el menú del rol.
- **No es seguridad real**: alguien podría manipular el frontend. Por eso existen las capas 2 y 3.

### Capa 2: ruta (rol)

Cada ruta declara los roles permitidos:

```js
router.post(
  '/entregar',
  verifyTokenAndRole(['student']),
  upload.single('archivo'),
  validarContenidoSubido,
  validarBody(tareasValidators.entregarTareaSchema),
  tareasController.entregarTarea
);
```

Si un profesor intenta entregar, recibe `403` **antes** de validar el cuerpo.

### Capa 3: servicio (propiedad e inscripción)

El rol no basta. El servicio comprueba:

- ¿El profesor es dueño del curso?
- ¿El profesor es dueño de la tarea?
- ¿El alumno está inscrito en el curso?
- ¿El recurso pertenece a un curso del que el usuario es propietario/inscrito?

Funciones clave:

| Función | Qué valida |
|---|---|
| `verificarProfesorDuenoCurso(usuario, courseId)` | `curso.profesorId` o `curso.teacherId` coincide con el UID. |
| `verificarProfesorDuenoTarea(tareaId, usuario)` | `tarea.teacherId` coincide con el UID. |
| `verificarInscripcionAlumno(studentId, courseId)` | Arreglos embebidos del curso o colección `enrollments`. |
| `verificarProfesorDuenoCursoBiblioteca(...)` | Propiedad del curso antes de subir/eliminar un recurso. |

---

## 9. Matriz de permisos

| Acción | Estudiante | Profesor | Regla adicional |
|---|---|---|---|
| Ver su perfil (`GET /me`) | ✅ | ✅ | Token válido. |
| Cambiar su nombre (`PATCH /me`) | ✅ | ✅ | Solo `name`. |
| Cambiar su contraseña | ✅ | ✅ | Debe conocer la actual. |
| Listar cursos | ✅ | ✅ | Solo los suyos/inscritos. |
| Crear curso | ❌ | ✅ | — |
| Editar/borrar curso | ❌ | ✅ | Debe ser dueño. |
| Inscribir/desinscribir alumno | ❌ | ✅ | Debe ser dueño del curso. |
| Crear tarea | ❌ | ✅ | Debe ser dueño del curso. |
| Listar tareas | ✅ | ✅ | Alumno: cursos inscritos. Profesor: las que creó. |
| Ver detalle de tarea | ✅ | ✅ | Alumno inscrito o profesor dueño. |
| Editar/borrar tarea | ❌ | ✅ | Debe ser dueño de la tarea. |
| Entregar tarea | ✅ | ❌ | Alumno inscrito; `uid` desde el token. |
| Ver entregas de una tarea | ❌ | ✅ | Profesor dueño de la tarea. |
| Ver su propia entrega | ✅ | ❌ | Alumno inscrito. |
| Calificar entrega | ❌ | ✅ | Profesor dueño de la tarea. |
| Ver historial de calificaciones | ✅ | ❌ | Solo las propias. |
| Subir recurso de biblioteca | ❌ | ✅ | Dueño del curso. |
| Listar biblioteca | ✅ | ✅ | Alumno: cursos inscritos. Profesor: lo que subió. |
| Eliminar recurso | ❌ | ✅ | Dueño del curso/recurso. |
| Descargar archivo | ✅ | ✅ | URL firmada vigente. |

### Lo que se bloquea explícitamente

- Profesor en `/api/tareas/entregar` → `403` ("Solo un alumno puede realizar esta acción").
- Alumno en `POST /api/tareas` → `403` (ruta `teacher`).
- Alumno en `PATCH /api/entregas/:id/calificar` → `403` (ruta `teacher`).
- Profesor en `GET /api/calificaciones` → `403` (ruta `student`).
- Profesor en curso ajeno → `403` ("No tienes permiso...").
- Alumno en tarea de curso no inscrito → `403` ("No estás inscrito...").

---

## 10. Sesión en el frontend

### Login exitoso

```js
SeleriumSession.saveSession(result);
```

Guarda:

- `token`
- `tokenType`
- `user` (uid, name, email, matricula, role)

### Guard

- Sin token → login.
- Con token → `GET /api/auth/me`.
- `401/403/404` → limpia y login.
- `503`/red → usa el usuario guardado (tolera backend caído/mock).

### Logout

1. `clearSession()` borra `token`, `tokenType`, `user` y claves de activación.
2. Si había token, guarda `selerium:logoutMark` en `localStorage`.
3. Redirige al login con `window.location.replace`.
4. Si el navegador restaura la página desde bfcache, el guard detecta el cambio de marca y vuelve al login.

### Expiración

- El JWT expira a las 8 h.
- Cualquier petición protegida responde `401`.
- `api.js` limpia la sesión y redirige al login.
- No hay refresh token.

---

## 11. Usuarios mock (solo `MOCK_MODE=true`)

| Email | Matrícula | Rol | Contraseña | Estado |
|---|---|---|---|---|
| `alumno@escuela.edu` | `A2024001` | `student` | `comodin123` | No activado (prueba de activación) |
| `alumno2@escuela.edu` | `A2024002` | `student` | `password123` | Activado |
| `profesor@escuela.edu` | `P2024001` | `teacher` | `password123` | Activado |

**Importante:** en mock, `/api/auth/me` responde `503`; el guard lo tolera y usa el usuario guardado. Los endpoints de cursos/tareas/biblioteca también responden `503`. Usa mock solo para autenticación.

---

## 12. Pruebas de autenticación para mañana

### 12.1 Login de alumno

```bash
curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"alumno2@escuela.edu","password":"password123"}'
```

**Esperado:** `200`, `requiresActivation:false`, `token`, `data.user.role = "student"`.

### 12.2 Login de profesor

```bash
curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"profesor@escuela.edu","password":"password123"}'
```

**Esperado:** `200`, `token`, `data.user.role = "teacher"`.

### 12.3 Contraseña incorrecta

```bash
curl -i -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"alumno2@escuela.edu","password":"incorrecta"}'
```

**Esperado:** `401 INVALID_CREDENTIALS`.

### 12.4 Sin token

```bash
curl -i http://localhost:3000/api/cursos
```

**Esperado:** `401 UNAUTHORIZED`.

### 12.5 Token inválido

```bash
curl -i http://localhost:3000/api/cursos \
  -H 'Authorization: Bearer token.falso.aqui'
```

**Esperado:** `401 UNAUTHORIZED`.

### 12.6 Rol incorrecto

Con el token de alumno:

```bash
curl -i -X POST http://localhost:3000/api/tareas \
  -H "Authorization: Bearer $TOKEN_ALUMNO" \
  -H 'Content-Type: application/json' \
  -d '{}'
```

**Esperado:** `403 FORBIDDEN` (el rol se comprueba antes que el cuerpo).

Con el token de profesor:

```bash
curl -i http://localhost:3000/api/calificaciones \
  -H "Authorization: Bearer $TOKEN_PROFESOR"
```

**Esperado:** `403 FORBIDDEN`.

### 12.7 Perfil (`/me`) — solo modo real

```bash
curl -s http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer $TOKEN_ALUMNO"
```

**Esperado en modo real:** `200` con `data.uid`, `name`, `email`, `matricula`, `role`.
**En mock:** `503 FIRESTORE_UNAVAILABLE` (no es un fallo del login).

### 12.8 Activación

```bash
# 1. Login con la cuenta no activada
curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"alumno@escuela.edu","password":"comodin123"}'
```

**Esperado:** `requiresActivation:true`, `data.userId = "mock-uid-001"`.

```bash
# 2. Activar con una contraseña nueva
curl -s -X POST http://localhost:3000/api/auth/activate \
  -H 'Content-Type: application/json' \
  -d '{"userId":"mock-uid-001","newPassword":"NuevaClave123!"}'
```

**Esperado:** `200 ACTIVATED`.

```bash
# 3. Login con la nueva contraseña
curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"alumno@escuela.edu","password":"NuevaClave123!"}'
```

**Esperado:** `200` con token.

> La activación en mock modifica el usuario en memoria. Si reinicias el backend, vuelve a estar no activado con `comodin123`.

### 12.9 Decodificar el JWT (sin verificarlo)

```bash
node -e '
const t = process.argv[1];
const p = JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString());
console.log({ uid: p.uid, role: p.role, iss: p.iss, exp: new Date(p.exp*1000).toISOString() });
' "$TOKEN_ALUMNO"
```

**Qué mostrar:** `uid`, `role`, `iss`, `exp`. **No mostrar** el token completo ni el secreto.

### 12.10 Logout y botón Atrás

1. Iniciar sesión.
2. Entrar a una vista privada.
3. Cerrar sesión.
4. Pulsar Atrás.
5. **Esperado:** volver al login, no a la vista privada.

Esto valida el fix de bfcache (`logoutMark` + `pageshow`).

---

## 13. Riesgos de seguridad y mejoras

| Prioridad | Riesgo | Por qué importa | Mejora |
|---|---|---|---|
| Alta | `POST /api/auth/register` público con `role: teacher` | Cualquiera puede crearse una cuenta docente. | Restringir a invitación/admin; no aceptar rol desde el body público. |
| Alta | Activación por `userId` sin token de un solo uso | Si se conoce el correo, la matrícula o el UID de una cuenta sin activar, se puede fijar su contraseña; la rama de activación ni siquiera verifica la contraseña actual. | Token de activación temporal, firmado y de un solo uso; verificar identidad antes de activar. |
| Alta | `serviceAccountKey.json` versionado | La clave privada de Firebase está en Git. | Rotar, eliminar del índice y limpiar historial. |
| Alta | Token de GitHub embebido en el remoto | Cualquiera con acceso al repo puede verlo. | Rotar y reconfigurar `origin`. |
| Media | JWT de 8 h sin revocación | Un token filtrado sirve hasta expirar. | Refresh tokens/revocación o sesiones en servidor. |
| Media | Rol en el JWT | Un cambio de rol tarda en aplicarse. | Tokens cortos o consulta de rol en acciones críticas. |
| Media | Login revela si el usuario existe | Facilita enumeración de cuentas. | Mensaje genérico. |
| Media | Sin MFA | Solo contraseña. | Segundo factor para docentes/admin. |
| Media | Sin recuperación de contraseña | Un usuario bloqueado no puede entrar. | Flujo de reset por correo. |
| Baja | Rate limit por IP | Detrás de proxy puede afectar a todos. | `trust proxy` y límites por cuenta. |
| Baja | Sin verificación de correo | Un correo inventado puede registrarse. | Verificación por email. |
| Baja | Sin bitácora de auditoría | No hay rastro de accesos/cambios. | Log de eventos de auth. |

**Cómo decirlo sin sonar mal:**

> "La autenticación funciona y está probada. Tenemos identificados los endurecimientos para producción: restringir el registro de docentes, usar tokens de activación de un solo uso y rotar los secretos que hoy están en el repositorio. Son mejoras de la siguiente fase, no fallos del flujo actual."

---

## 14. Cómo explicarlo en 30 segundos

> "El usuario entra con correo o matrícula. El backend busca su documento en Firestore, verifica la contraseña con bcrypt y, si la cuenta está activa, firma un JWT de 8 horas con su UID y rol. En cada petición protegida el middleware valida firma, emisor y expiración; luego el servicio comprueba que el profesor sea dueño del curso o que el alumno esté inscrito. El frontend guarda el token en `sessionStorage`, lo envía en `Authorization` y, ante un 401, limpia la sesión y vuelve al login. La separación de roles no depende de la interfaz: se aplica en la ruta y en el servicio."

## 15. Preguntas probables

**¿Por qué JWT y no sesiones?**
Porque la API es stateless y el frontend es estático. El costo es que no hay revocación inmediata ni refresh.

**¿Dónde se guarda el token?**
En `sessionStorage`; se pierde al cerrar la pestaña. No se usa `localStorage` para reducir exposición.

**¿Qué pasa si el token expira?**
La API responde `401`; `api.js` limpia la sesión y redirige al login. No hay refresh automático.

**¿Puede un alumno cambiar su rol?**
No. El rol es inmutable desde `PATCH /api/auth/me`; solo se puede cambiar en Firestore/administración. Además, el JWT viejo conservaría el rol anterior hasta expirar.

**¿Cómo se impide que un alumno vea tareas de otro curso?**
El listado parte de los cursos en los que está inscrito y el detalle vuelve a validar la inscripción. No se confía en un `courseId` enviado por el cliente.

**¿Cómo se impide que un profesor califique tareas de otro?**
La ruta exige `teacher` y el servicio verifica que la tarea pertenezca a un curso del que es dueño.

**¿Qué pasa si alguien comparte una URL de archivo?**
La URL firmada funciona hasta que expira (1 h por defecto). Es un enlace bearer: quien lo tenga puede usarlo. Para mayor seguridad se puede acortar el TTL o añadir autenticación adicional.

**¿Por qué el login dice "usuario no encontrado" o "contraseña incorrecta"?**
Hoy distingue ambos casos; es cómodo para el usuario pero facilita la enumeración. Está en la lista de mejoras.

**¿Hay bloqueo de cuenta?**
No hay bloqueo permanente; hay rate limit por IP: 20 intentos fallidos en 15 minutos.

**¿Se puede usar Google Workspace?**
No. El botón solo muestra "próximamente". La autenticación es propia.

---

## 16. Enlaces

- Anterior: [`04_Backend.md`](04_Backend.md)
- Siguiente: [`06_FTP_y_Almacenamiento.md`](06_FTP_y_Almacenamiento.md)
- Contrato original: [`../../selerium-backend/docs/AUTH.md`](../../selerium-backend/docs/AUTH.md)
- Pruebas: [`07_Puesta_en_Marcha_y_Pruebas.md`](07_Puesta_en_Marcha_y_Pruebas.md)
