Relaciones: [[00_Índice_Bitácoras]], [[2026-11-16 Adaptación móvil del frontend]], [[2026-11-09 Integración del frontend de alumno]], [[Arquitectura_FE]].

# 🛠️ Bypass de desarrollo para vistas del frontend — 22 de noviembre de 2026

**Área:** Frontend (JavaScript)  
**Estado:** ✅ Implementado y verificado  
**Alcance:** `session.js`, `auth-guard.js`, `api.js`, `login.js` y README  
**Rama:** `vista-phone` (cambios sin commit)

## 🎯 Objetivo

Permitir que un desarrollador abra y maquete cualquiera de las nueve vistas
protegidas sin depender de un login ni de una cuenta de Firestore, sin tocar
las plantillas HTML y sin alterar el comportamiento normal de autenticación.

## ⚙️ Cómo funciona

| Acción | Resultado |
|---|---|
| Abrir una vista con `?dev=1` | Activa el modo dev y guarda la preferencia en `localStorage`. |
| Navegar a otra vista sin parámetro | El modo dev sigue activo por la preferencia guardada. |
| Abrir con `?dev=0` | Apaga el modo y borra la preferencia. |
| Pulsar **Desactivar** en el banner | Navega a la misma vista con `?dev=0`. |
| Pulsar **Cerrar sesión** | Limpia la sesión, apaga el modo dev y va al login. |
| Iniciar sesión con credenciales reales | Desactiva el modo dev; el login real siempre tiene prioridad. |

El usuario simulado se deriva de la carpeta:

- `Templates/Alumnos/` → rol `student`, nombre «Estudiante de prueba», matrícula `DEV`.
- `Templates/Profesores/` → rol `teacher`, nombre «Profesor de prueba», matrícula `DEV`.

`auth-guard.js` resuelve `window.SeleriumAuthReady` con ese usuario, de modo que
`clases.js` y `tareas.js` siguen ejecutando su lógica normal. El sidebar también
recibe el rol simulado porque `SeleriumSession.getRole()` consulta al usuario de
desarrollo.

## 🔒 Límites de seguridad

- El modo solo se acepta en hosts locales: `localhost`, `127.0.0.1`, `[::1]`,
  `*.local`, rangos privados (`10/8`, `192.168/16`, `172.16/12`) y el equipo
  `machenikel16p`. En un dominio público `?dev=1` se ignora.
- El bypass es **solo de frontend**. El backend sigue validando el JWT en cada
  endpoint; sin token, las vistas muestran su error de carga normal.
- En modo dev, `api.js` no redirige al login ante un `401`, pero sí propaga el
  error para que la vista lo muestre.
- No se modifican `.env`, usuarios de Firestore ni código del backend.
- Sin `?dev=1` ni preferencia guardada, el flujo de autenticación es idéntico al
  anterior: sin token se redirige al login y con token se valida `/api/auth/me`.

## 📁 Archivos modificados

- `selerium-frontend/src/services/session.js`: flag persistente, allowlist de
  hosts, usuario simulado y `disableDevMode()`.
- `selerium-frontend/src/js/auth-guard.js`: rama de desarrollo, banner y salida
  por logout.
- `selerium-frontend/src/services/api.js`: no redirigir ante `401` en modo dev.
- `selerium-frontend/src/js/login.js`: un login real apaga el modo dev.
- `README.md`: uso del modo dev.
- `Tratado/Bitacoras_Desarrolladores/00_Índice_Bitácoras.md`: alta de esta nota.

No se editó ninguna de las nueve plantillas HTML que cargan `auth-guard.js`.

## 🧪 Verificación

- `node --check` sobre los cuatro archivos JavaScript modificados.
- `git diff --check` sin errores de espacios.
- Arnés de Node con `window`, `localStorage`, `sessionStorage` y DOM simulados:
  **34/34 comprobaciones correctas**. Cubre activación, persistencia, `?dev=0`,
  bloqueo en host público, IP privada, rol por carpeta, banner, logout, login
  normal sin token, respuestas `401` con y sin modo dev, y tolerancia a un
  `session.js` antiguo en caché.
- Firefox 159 headless + WebDriver BiDi, viewport móvil `390×844`:
  - `Profesores/inicio.html?dev=1` carga sin login, rol `teacher`, banner
    visible y sidebar cerrado (`visibility: hidden`).
  - `Alumnos/tareas.html` sin parámetro conserva el modo por `localStorage` y
    muestra rol `student`.
  - El enlace **Desactivar** lleva a `?dev=0`, apaga el modo y termina en
    `/index.html` sin banner.
  - **Cerrar sesión** en modo dev limpia `localStorage` y vuelve al login.
  - El banner queda abajo a la derecha y no se superpone con **Cerrar sesión**.
  - La vista de tareas sin backend se queda en la página y muestra su error de
    conexión, sin redirigir.

## 📌 Pendientes

- Decidir si el modo dev debe permanecer en la rama o retirarse antes de un
  despliegue público.
- Si se publica en un host nuevo, añadirlo a la allowlist solo si se necesita
  probar el bypass allí; por defecto los dominios públicos quedan bloqueados.
