# 03 · Frontend

> **Idea central:** el frontend es HTML, CSS y JavaScript vanilla, sin framework ni bundler. La reutilización se logra con módulos JS compartidos y convenciones, no con componentes de framework.

---

## 1. Stack y filosofía

| Pieza | Tecnología |
|---|---|
| Markup | HTML5 semántico |
| Estilos | CSS3 con variables, grid, flexbox y media queries |
| Lógica | JavaScript ES6+ (modules por IIFE, sin imports) |
| Fuentes | Google Fonts: Inter + Lora |
| Servidor | Cualquier servidor estático (`python3 -m http.server`) |
| Build | **Ninguno** |

### Por qué sin framework

- El equipo podía entregar más rápido sin aprender/configurar React.
- No hay `node_modules` ni build que falle en la presentación.
- Se puede abrir con un servidor estático simple.
- El foco está en entender HTTP, sesión, formularios y DOM.

### Costos que hay que reconocer

- No hay componentes reutilizables como en React.
- El HTML de layout se repite entre páginas.
- El estado se maneja a mano.
- No hay router: cada enlace es una recarga.
- No hay tests automatizados de frontend.

> `selerium-frontend/package.json` **no tiene script de build** y sus dependencias no se usan para servir el frontend. No ejecutes `npm install` allí esperando un dev server: se sirve la carpeta tal cual.

---

## 2. Estructura

```
selerium-frontend/
├── index.html                     Login
├── 404.html                       Página de error
├── public/assets/                 Logo e imágenes
├── Templates/
│   ├── registro.html              Activación de cuenta
│   ├── Alumnos/
│   │   ├── inicio.html
│   │   ├── horario.html
│   │   ├── calendario.html
│   │   ├── tareas.html
│   │   ├── clases.html
│   │   ├── calificaciones.html
│   │   ├── biblioteca.html
│   │   └── comunicacion.html
│   └── Profesores/
│       └── inicio.html
└── src/
    ├── services/
    │   ├── session.js             Sesión en sessionStorage
    │   └── api.js                 Cliente HTTP + JWT + errores
    ├── js/
    │   ├── login.js               Login
    │   ├── registro.js            Activación
    │   ├── auth-guard.js          Protección de páginas
    │   ├── shared/
    │   │   ├── sidebar.js         Menú canónico y drawer
    │   │   └── ui.js              Toasts, modales, formato
    │   └── Alumnos/
    │       ├── inicio.js
    │       ├── tareas.js
    │       ├── clases.js
    │       ├── biblioteca.js
    │       ├── calificaciones.js
    │       ├── calendario.js
    │       └── comunicacion.js
    └── assets/styles/
        ├── global.css             Variables y base
        ├── login.css
        ├── registro.css
        ├── navigation.css
        ├── ui.css
        ├── Alumnos/*.css
        └── Profesores/inicio.css
```

### Archivos legacy vacíos

Estos archivos existen pero **no se usan** en la aplicación activa:

- `src/Apps.js`
- `src/index.js`
- `src/views/LoginViews.js`
- `src/routes/AppRouter.js`

Son restos de un intento de estructura tipo SPA. No los presentes como arquitectura actual.

---

## 3. Mapa de páginas y scripts

Todas las páginas privadas cargan los scripts en este orden:

```html
<script src="../../src/services/session.js"></script>
<script src="../../src/services/api.js"></script>
<script src="../../src/js/shared/ui.js"></script>
<script src="../../src/js/shared/sidebar.js"></script>
<script src="../../src/js/auth-guard.js"></script>
<!-- JS específico de la vista -->
```

| Página | JS específico | Estado |
|---|---|---|
| `index.html` | `login.js` | Conectado |
| `Templates/registro.html` | `registro.js` | Conectado (activación) |
| `Templates/Alumnos/inicio.html` | `inicio.js` | Parcial |
| `Templates/Alumnos/tareas.html` | `tareas.js` | **Conectado** |
| `Templates/Alumnos/clases.html` | `clases.js` | **Conectado** |
| `Templates/Alumnos/biblioteca.html` | `biblioteca.js` | Prototipo |
| `Templates/Alumnos/calificaciones.html` | `calificaciones.js` | Prototipo |
| `Templates/Alumnos/calendario.html` | `calendario.js` | Prototipo |
| `Templates/Alumnos/comunicacion.html` | `comunicacion.js` | Prototipo |
| `Templates/Alumnos/horario.html` | — | Prototipo estático |
| `Templates/Profesores/inicio.html` | — | Parcial |

**Orden importante:** `auth-guard.js` necesita que `session.js` y `api.js` ya estén cargados. `sidebar.js` necesita `session.js` para saber el rol. `ui.js` debe ir antes de los scripts que usan `SeleriumUI`.

---

## 4. Módulos compartidos

### 4.1 `session.js` — la sesión del navegador

Guarda en `sessionStorage`:

| Clave | Contenido |
|---|---|
| `token` | JWT devuelto por el login. |
| `tokenType` | `Bearer`. |
| `user` | Datos públicos: `uid`, `name`, `email`, `matricula`, `role`. |
| `activationUserId` | UID temporal para activar la cuenta. |
| `activationEmail` | Correo temporal para precargar la activación. |

En `localStorage` guarda:

- `selerium:logoutMark`: marca de logout para invalidar páginas restauradas desde bfcache.
- `selerium:sidebar-collapsed`: preferencia de menú colapsado.

**¿Por qué `sessionStorage` y no `localStorage`?**

- La sesión termina al cerrar la pestaña.
- No queda el token persistente en el equipo.
- El backend sigue siendo la fuente de verdad: cada petición protegida valida el JWT.

**Funciones**

```js
SeleriumSession.saveSession(payload);
SeleriumSession.updateUser(user);
SeleriumSession.getToken();
SeleriumSession.getUser();
SeleriumSession.getRole();
SeleriumSession.isAuthenticated();
SeleriumSession.clearSession();
SeleriumSession.getLogoutMark();
```

**Detalle del logout y bfcache**

Al cerrar sesión se guarda `Date.now()` en `localStorage`. Cuando el navegador restaura una página desde la caché de historial (`pageshow` con `persisted=true`), `auth-guard.js` compara la marca actual con la que había al cargar. Si cambió, redirige al login. Así el botón Atrás no muestra una página privada después de cerrar sesión.

### 4.2 `api.js` — el único cliente HTTP

Responsabilidades:

- Calcular la URL base: `window.SELERIUM_API_URL` o `http://<host-actual>:3000`.
- Adjuntar `Authorization: Bearer <token>` en peticiones autenticadas.
- Enviar JSON o `FormData` correctamente.
- Normalizar errores `{ success, message, code }`.
- Ante `401`, limpiar la sesión y redirigir al login (salvo que ya esté en el login).
- Mostrar una barra de progreso global.
- Aplicar timeouts: 15 s para JSON, 60 s para `FormData`.
- Exponer atajos: `getCursos`, `getTareas`, `getTarea`, `getMiEntrega`, `entregarTarea`.

Uso típico:

```js
const respuesta = await SeleriumAPI.get('/api/tareas');
const tareas = respuesta.data;
```

Subida:

```js
const formData = new FormData();
formData.append('tareaId', tareaId);
formData.append('archivo', archivo);
await SeleriumAPI.upload('/api/tareas/entregar', formData);
```

**Manejo de errores**

```js
try {
  await SeleriumAPI.get('/api/cursos');
} catch (error) {
  if (error.status === 401) {
    // api.js ya limpió la sesión y redirigió
  } else if (error.status === 403) {
    // rol o propiedad incorrectos
  } else if (error.status === 0) {
    // backend caído o timeout
  }
}
```

**Cambiar de backend sin tocar código**

```html
<script>
  window.SELERIUM_API_URL = 'http://192.168.1.50:3000';
</script>
<script src="./src/services/api.js"></script>
```

### 4.3 `auth-guard.js` — protección de páginas privadas

Hace cinco cosas:

1. Si no hay token, redirige al login.
2. Valida el token contra `GET /api/auth/me`.
3. Actualiza los datos del usuario en `sessionStorage`.
4. Redirige si el rol no corresponde a la carpeta (`Alumnos` vs `Profesores`).
5. Maneja logout y restauración desde bfcache.

**Comportamiento ante errores**

| Respuesta de `/me` | Acción |
|---|---|
| `200` | Actualiza usuario y pinta nombre/avatar. |
| `401`, `403`, `404` | Limpia sesión y va al login. |
| `503` o error de red | **No borra la sesión**; usa el usuario guardado y deja que la vista muestre su error. |

Ese último caso es clave para `MOCK_MODE=true`: `/me` devuelve 503, pero el guard tolera y permite entrar con los datos del login.

**Esperar la validación en una vista**

```js
document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.SeleriumAuthReady;
  if (!user) return; // el guard ya redirigió
  // pintar la vista
});
```

**Pintado automático**

El guard actualiza:

- `.profile strong`, `.profile small`, `.profile .avatar`
- `[data-session-name]`
- `[data-session-role]`
- `[data-session-matricula]`
- `[data-session-avatar]`

### 4.4 `sidebar.js` — menú único

- Sustituye el contenido de `<aside class="sidebar">` por el menú canónico.
- Elige `MENU_ALUMNO` o `MENU_PROFESOR` según el rol.
- Marca la página activa con `aria-current="page"`.
- Renderiza los elementos no disponibles como `<span aria-disabled="true">`.
- Crea el botón hamburguesa en la topbar.
- Crea el overlay y maneja el drawer.
- Atrapa el foco dentro del menú abierto.
- Cierra con `Escape`, clic fuera o botón de cerrar.
- Guarda la preferencia de colapso en `localStorage`.
- Ajusta el menú según la altura de la ventana.

### 4.5 `ui.js` — capa de interfaz

| Utilidad | Uso |
|---|---|
| `SeleriumUI.toast(mensaje, {type})` | Notificaciones no bloqueantes. |
| `SeleriumUI.confirm(...)` | Confirmación accesible que devuelve una promesa. |
| `SeleriumUI.setButtonLoading(btn, loading, texto)` | Evita dobles envíos y muestra "Entrando…". |
| `SeleriumUI.escapeHtml(valor)` | Escapa texto antes de insertarlo en HTML. |
| `SeleriumUI.initials(nombre)` | Calcula iniciales para el avatar. |
| `SeleriumUI.formatDate(...)` | Formatea fechas de forma legible. |
| Modales | Apertura/cierre, `Escape`, clic en fondo, foco atrapado y bloqueo de scroll. |

**Regla de seguridad:** cuando se inserta texto que viene del backend o del usuario, usar `escapeHtml` antes de `innerHTML`. Las plantillas que son puramente estáticas pueden usar `innerHTML` sin riesgo.

---

## 5. Flujos del frontend

### 5.1 Login (`login.js`)

```mermaid
flowchart TD
    A[Submit] --> B{¿Campos completos?}
    B -- No --> C[Mostrar error]
    B -- Sí --> D[POST /api/auth/login]
    D --> E{¿requiresActivation?}
    E -- Sí --> F[Guardar activationUserId/email]
    F --> G[Ir a registro.html]
    E -- No --> H{¿token?}
    H -- No --> I[Error: servidor sin token]
    H -- Sí --> J[SeleriumSession.saveSession]
    J --> K{role}
    K -- student --> L[Templates/Alumnos/inicio.html]
    K -- teacher --> M[Templates/Profesores/inicio.html]
    K -- otro --> N[Limpiar sesión + error]
```

Detalles:

- El botón se bloquea con `setButtonLoading`.
- El estado se muestra en `#status` con `role="status"`.
- Al volver con Atrás/Adelante (`pagehide`/`pageshow`) se limpia el formulario, se desbloquea el botón y se resetea el ojo de la contraseña.
- El botón de Google Workspace solo muestra "próximamente".
- "Recordar mi cuenta" y "¿Olvidaste tu contraseña?" no tienen lógica: son elementos visuales. No hay recuperación de contraseña implementada.

### 5.2 Activación (`registro.js`)

- No es un registro libre: espera `activationUserId` en `sessionStorage`.
- Precarga el correo y lo deshabilita.
- Valida la contraseña en vivo con cinco reglas.
- Llama directamente a `POST /api/auth/activate` con `fetch` (no usa `api.js` porque aún no hay sesión).
- Al terminar, limpia las claves temporales y vuelve al login.

### 5.3 Tareas (`tareas.js`)

Consume:

- `GET /api/tareas`
- `GET /api/tareas/:id` (incluye `miEntrega`)
- `POST /api/tareas/entregar` (multipart)

Reglas de cliente:

- Tamaño máximo 10 MB antes de subir.
- Acepta PDF, Word, Excel, PowerPoint, texto, ZIP/RAR, imágenes, audio y video.
- Muestra skeletons durante la carga.
- Muestra estados: pendiente, vencida, entregada, tardía, calificada.
- Si ya hay entrega, muestra el archivo y permite reemplazarlo.
- El alumno **nunca** envía `alumnoId`: el backend lo toma del JWT.

### 5.4 Clases (`clases.js`)

- Consume `GET /api/cursos`.
- Construye tarjetas con datos reales.
- Filtra por "Todas / Favoritas".
- Los favoritos son un `Set` local: no persisten.
- Muestra estado vacío si no hay cursos.

### 5.5 Vistas prototipo

| Vista | Qué hace hoy | Qué falta |
|---|---|---|
| `biblioteca.js` | Filtra tarjetas estáticas y guarda en memoria. | Consumir `/api/biblioteca`, descargar archivos, persistir guardados. |
| `calificaciones.js` | Filtra filas de una tabla de ejemplo. | Consumir `/api/calificaciones`, descargar boleta. |
| `calendario.js` | Filtra eventos y muestra toast. | Endpoint de eventos y recordatorios. |
| `comunicacion.js` | Agrega mensajes al DOM localmente. | Endpoints de mensajes, persistencia, tiempo real. |
| `horario.html` | Tabla estática. | Endpoint de horarios y datos reales. |

---

## 6. Cómo se sirve

Desde `selerium-frontend/`:

```bash
python3 -m http.server 5500
```

Abrir:

```text
http://localhost:5500
```

También funciona con Live Server de VS Code u otro servidor estático. **No abras `index.html` con `file://`**: el navegador bloquea `fetch` y CORS, y las rutas relativas cambian.

### CORS

El backend acepta por defecto `localhost` y `127.0.0.1` en cualquier puerto. Si sirves el frontend desde otra IP o dominio, configura `CORS_ORIGINS` en el `.env` del backend:

```env
CORS_ORIGINS=http://192.168.1.50:5500,https://miapp.com
```

---

## 7. Cómo añadir una página conectada (receta)

1. Copia una página existente como base (por ejemplo `clases.html`).
2. Incluye los scripts en el orden correcto.
3. Espera la sesión:

```js
document.addEventListener('DOMContentLoaded', async () => {
  const user = await window.SeleriumAuthReady;
  if (!user) return;
  cargarDatos();
});
```

4. Llama a la API:

```js
const respuesta = await SeleriumAPI.get('/api/recurso');
const datos = respuesta.data;
```

5. Renderiza con `escapeHtml` para texto dinámico.
6. Maneja estados:
   - cargando (`aria-busy="true"` + skeleton),
   - vacío (mensaje explicativo),
   - error (`role="status"` + opción de reintentar).
7. Prueba con token de alumno y de profesor.
8. Prueba en móvil (ancho < 900 px).

---

## 8. Seguridad en el frontend

| Tema | Decisión |
|---|---|
| Token | `sessionStorage`, no `localStorage`. |
| JWT en URLs | **No**: las descargas usan URL firmada, no el JWT. |
| XSS | `escapeHtml` antes de insertar texto dinámico. |
| Roles | El guard de carpetas es UX; la seguridad real la aplica el backend. |
| Secretos | El frontend no contiene claves de Firebase ni contraseñas. |
| Errores | Se muestra el mensaje del backend, sin *stack traces*. |
| Redirecciones | `window.location.replace` para no dejar la página protegida en el historial. |

**Limitación:** cualquier persona con el token puede usarlo hasta que expire. No hay revocación ni refresh token. Si el token se filtra, hay que rotar el `JWT_SECRET` o esperar la expiración.

---

## 9. Limitaciones y deuda técnica

1. No hay router: cada navegación recarga la página.
2. No hay componentes: el HTML de topbar/layout se repite.
3. No hay bundler ni minificación.
4. No hay tests de frontend.
5. No hay TypeScript ni linting.
6. El estado de prototipos vive en memoria y se pierde al recargar.
7. Los estilos tienen variables duplicadas entre archivos.
8. `package.json` del frontend no refleja la aplicación real.
9. Hay archivos legacy vacíos que conviene borrar o documentar.
10. No hay manejo centralizado de "sin conexión" más allá de los toasts.

---

## 10. Cómo explicarlo en 30 segundos

> "El frontend es estático: HTML, CSS y JavaScript sin framework. La sesión se guarda en `sessionStorage`; un cliente único (`api.js`) adjunta el JWT y normaliza errores; un guard (`auth-guard.js`) valida `/api/auth/me`, protege las carpetas por rol y maneja el logout y el botón Atrás. El menú y los componentes de UI son compartidos. Las pantallas conectadas son login, activación, tareas y clases; las demás son prototipos visuales."

## 11. Preguntas probables

**¿Por qué no usaron React?**
Por velocidad y simplicidad: no hay build, se sirve estático y el equipo podía mantenerlo. El costo es más repetición de HTML y ausencia de componentes.

**¿Dónde se guarda el token?**
En `sessionStorage`, para que la sesión termine al cerrar la pestaña. No se guarda en `localStorage`.

**¿Cómo evitan que un alumno entre al portal del profesor?**
Dos capas: el guard revisa la carpeta según el rol, y el backend valida el rol en cada endpoint. La segunda es la que realmente protege.

**¿Qué pasa si el backend está caído?**
`api.js` muestra un error de conexión. `auth-guard.js` no borra la sesión si el fallo es de red/503; deja entrar con los datos guardados y cada vista muestra su propio error.

**¿Cómo se actualiza el nombre en la interfaz?**
`GET /api/auth/me` devuelve el perfil público y el guard actualiza `[data-session-name]`, el avatar y el perfil del sidebar.

**¿Hay tests de frontend?**
No automatizados. Sí se prueba manualmente el flujo conectado y se documentan los casos en [`07_Puesta_en_Marcha_y_Pruebas.md`](07_Puesta_en_Marcha_y_Pruebas.md).

---

## 12. Enlaces

- Anterior: [`02_UX_UI.md`](02_UX_UI.md)
- Siguiente: [`04_Backend.md`](04_Backend.md)
- Autenticación: [`05_Autenticacion_y_Roles.md`](05_Autenticacion_y_Roles.md)
- Pruebas: [`07_Puesta_en_Marcha_y_Pruebas.md`](07_Puesta_en_Marcha_y_Pruebas.md)
