Relaciones: [[@BK2_Antonio]], [[Arquitectura_FE]], [[Componentes_y_Vistas]], [[Backlog]], [[Sprint_01]].

# 🎨 Reorganización del frontend por roles

**Fecha:** 5 de noviembre de 2026  
**Área:** Frontend (HTML, CSS y JavaScript)  
**Estado:** ✅ Completado  
**Commit:** `2083491` — Reorganización de carpetas por Roles: Alumnos, Profesores y Coordinadores

## 🎯 Objetivo

Separar las páginas, estilos y scripts por rol para que el frontend pueda crecer sin mezclar archivos de Alumnos, Profesores y Coordinadores, y corregir todas las rutas que quedaron rotas al mover los archivos.

## 🗂️ Estructura resultante

```text
selerium-frontend/
├── index.html                      # Login
├── Templates/
│   ├── registro.html               # Activación de cuenta
│   ├── Alumnos/                    # 8 páginas del alumno
│   ├── Profesores/                 # .gitkeep (pendiente)
│   └── Coordinadores/              # .gitkeep (pendiente)
└── src/
    ├── assets/styles/
    │   ├── global.css
    │   ├── login.css
    │   ├── registro.css
    │   ├── Alumnos/                # 8 CSS del alumno
    │   ├── Profesores/             # .gitkeep
    │   └── Coordinadores/          # .gitkeep
    └── js/
        ├── login.js
        ├── registro.js
        ├── logo.js
        ├── Alumnos/                # 7 JS del alumno
        ├── Profesores/             # .gitkeep
        └── Coordinadores/          # .gitkeep
```

Páginas de Alumnos: `inicio`, `horario`, `calendario`, `tareas`, `clases`, `calificaciones`, `biblioteca` y `comunicacion`.

## 🔧 Cambios realizados

1. **Movimiento de páginas:** `pages/*.html` pasó a `Templates/Alumnos/*.html`; `pages/registro.html` quedó en `Templates/registro.html`. La carpeta `pages/` desapareció.
2. **Nombre definitivo:** se consolidó `Templates/` en lugar de la variante intermedia mal escrita `Templetes/`.
3. **Separación por rol:** los CSS y JS de Alumnos se movieron a `src/assets/styles/Alumnos/` y `src/js/Alumnos/`. Se crearon las carpetas equivalentes de Profesores y Coordinadores con `.gitkeep`.
4. **Renombres de CSS:** `dashboard.css` → `Alumnos/inicio.css` y `tareasPendientes.css` → `Alumnos/tareas.css` para que coincidan con el nombre de su página.
5. **Rutas corregidas:**
   - Las páginas dentro de `Templates/Alumnos/` usan `../../src/...`.
   - `Templates/registro.html` usa `../src/...`.
   - Los enlaces de “Cerrar sesión” apuntan a `../../index.html`.
   - `index.html` enlaza a `Templates/registro.html` y `login.js` redirige a `Templates/registro.html` y `Templates/Alumnos/inicio.html`.

## 🩹 Correcciones puntuales

- Se reparó la URL mal formada del fondo de `login.css` (Unsplash).
- Las portadas de `clases.css` que apuntaban a imágenes inexistentes se sustituyeron por degradados.
- Se corrigió la clase `Navigation` → `navigation` en `inicio.html` y se eliminó una etiqueta mal formada `<class="Navigation">` en `horario.html`.
- `inicio.js` ahora actualiza `page-title` (antes buscaba `welcome-title`).
- Se redirigieron enlaces muertos a páginas existentes: `ayuda.html` y `notificaciones.html` → `comunicacion.html`; `material-matematicas.html` → `biblioteca.html#matematicas`; `biologia.html` e `historia.html` → `clases.html`; `guia-biologia.html` → `biblioteca.html#biologia`.
- Se cambió la marca “aula” por “Selerium” en `calificaciones.html`.

## 🔐 Seguridad

- Se eliminó un token personal de GitHub embebido en `selerium-frontend/package.json`.
- **Importante:** el token sigue en el historial de Git; debe revocarse en GitHub. Borrar el archivo no elimina el secreto del historial.

## 📁 Archivos clave

| Archivo / carpeta | Responsabilidad |
|---|---|
| `selerium-frontend/Templates/` | Páginas HTML por rol. |
| `selerium-frontend/src/assets/styles/Alumnos/` | Estilos de las páginas de Alumnos. |
| `selerium-frontend/src/js/Alumnos/` | Interacciones de las páginas de Alumnos. |
| `selerium-frontend/index.html` | Login y enlace de activación. |
| `selerium-frontend/src/js/login.js` | Redirecciones de login y activación. |

## ✅ Verificación

- **0** referencias locales rotas en HTML y CSS.
- Las **10** páginas (8 de Alumnos + login + registro) cargaron con HTTP 200 y con sus estilos/scripts en un servidor estático local y en Firefox headless.
- La estructura de carpetas quedó reflejada en Git con 34 archivos modificados en el commit.

## ⚠️ Pendientes

- Redirección por rol después del login: hoy todos los usuarios van a `Templates/Alumnos/inicio.html`.
- Crear las páginas de Profesores y Coordinadores; sus carpetas solo tienen `.gitkeep`.
- Integrar el frontend con las APIs P1 (tareas, entregas, calificaciones y biblioteca) y guardar el JWT que ya devuelve el login.
- Centralizar la URL del backend: `login.js` y `registro.js` usan `http://localhost:3000` hardcodeado.
- El resto de vistas de Alumnos siguen siendo estáticas; solo login y registro llaman al backend.
