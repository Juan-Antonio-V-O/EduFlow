Relaciones: [[00_Índice_Bitácoras]], [[2026-11-09 Integración del frontend de alumno]], [[Arquitectura_FE]].

# 📱 Adaptación móvil del frontend — 16 de noviembre de 2026

**Área:** Frontend (HTML, CSS y JavaScript)  
**Estado:** ✅ Implementado y verificado  
**Alcance:** menú lateral compartido, 8 vistas del alumno, portal docente y login  
**Commit:** `47c80a0` — `Vista para moviles`

## 🎯 Objetivo

Hacer usable el frontend en teléfonos de 320 a 430 px y en landscape, sin introducir un bundler ni cambiar la identidad visual. El menú lateral compartido debía ocultarse detrás de un control móvil, el cierre de sesión debía seguir accesible sin recorrer todo el menú y cada vista debía evitar el desbordamiento horizontal de página.

`horario`, `calendario` y `comunicacion` siguen siendo vistas estáticas: solo se adaptó su presentación.

## 🧭 Menú lateral compartido

### Punto de corte

El drawer se activa con:

```css
(max-width: 900px), (max-height: 520px)
```

La segunda condición cubre teléfonos en landscape y ventanas de poca altura, donde el sidebar fijo dejaría el contenido sin ancho útil.

### Comportamiento

| Acción | Resultado |
|---|---|
| Pulsar la hamburguesa del topbar | Abre el drawer, muestra la capa oscura, bloquea el scroll de la página y lleva el foco al botón de cierre. |
| Pulsar la X | Cierra el drawer y devuelve el foco a la hamburguesa. |
| Tocar la capa oscura | Cierra el drawer. |
| Pulsar `Escape` | Cierra el drawer y devuelve el foco a la hamburguesa. |
| Elegir un enlace del menú | Cierra el drawer antes de navegar. |
| Girar el teléfono o volver a escritorio | Cierra el drawer y restaura el scroll. |
| Navegar con `Tab` | El foco queda atrapado entre el primer y el último elemento enfocable del menú. |

### Detalles de implementación

- `src/js/shared/sidebar.js` inyecta la hamburguesa, el botón de cierre y la capa oscura; también concentra la apertura, el cierre, el foco y el bloqueo de scroll.
- `src/assets/styles/navigation.css` define el drawer, el overlay, el topbar compacto, las tablas desplazables y los avisos de scroll.
- El sidebar mantiene su HTML canónico y el enlace activo se sigue calculando por página.
- El bloque inferior queda anclado al pie: la navegación puede hacer scroll interno, pero **Cerrar sesión** permanece visible.
- En móvil se oculta la tarjeta de ayuda y la navegación pasa a una sola columna.
- En escritorio no cambia el layout: el sidebar sigue visible y la hamburguesa no se muestra.
- Se usan `100dvh`, `env(safe-area-inset-*)`, `visibility: hidden` cuando está cerrado y z-index separados para topbar, overlay y drawer.

### Accesibilidad

- `aria-controls="sidebar-navigation"` en la hamburguesa.
- `aria-expanded` cambia entre `false` y `true`.
- El drawer abierto recibe `role="dialog"` y `aria-modal="true"`; al cerrarse se retiran.
- El overlay cambia `aria-hidden` según su estado.
- El foco se mueve al cierre al abrir, se atrapa con `Tab`/`Shift+Tab` y vuelve al disparador al cerrar.
- Los elementos deshabilitados del portal docente son `<span>` con `aria-disabled="true"`, sin `href` ni foco.

## 📱 Ajustes por vista

| Vista | Cambios principales |
|---|---|
| `inicio` | Topbar compacto, hero y tarjetas en una columna, estadísticas apiladas, filas de clase con salto de línea y acciones a ancho completo. |
| `horario` | Tabla con scroll horizontal, columna de horas fija, fila de descanso corregida, aviso “Desliza horizontalmente…” y recordatorios en una columna. |
| `calendario` | Pestañas con salto de línea, calendario desplazable, aviso de scroll, aside y exámenes en una columna. |
| `tareas` | Estadísticas, filtros, filas de tarea, detalle, acciones y zona de subida apilados; el botón de entrega se adapta al ancho. |
| `clases` | Tarjetas en una columna, portada más baja, cuerpo y bloque de tutoría con padding reducido. |
| `calificaciones` | Búsqueda en fila propia, tabla con scroll horizontal, columna de asignatura fija, aviso de scroll y resultados/detalle en una columna. |
| `biblioteca` | Libros en una columna, buscador y selector a ancho completo, metadatos de recursos envueltos y tarjetas de lectura/cita adaptadas. |
| `comunicacion` | Chat primero en `<=900px`, luego bandeja/contactos y finalmente panel docente; mensajes, compositor y contactos ajustados. |
| `inicio` (profesor) | Hero y contenido compactos; acciones a ancho completo; el menú docente también usa el drawer. |
| Login | Campos a `16px` en móvil para evitar el zoom automático de iOS; sin cambios en el diseño de escritorio. |

## 🧪 Verificación realizada

### Matriz móvil

Se probaron las **8 vistas del alumno** con Playwright/Chromium, usando la cuenta de prueba `alumno1@escuela.edu` contra el backend real con Firestore:

| Viewport | Resultado |
|---|---|
| `320×568` | ✅ Sin overflow de página; logout visible en el drawer |
| `360×800` | ✅ Sin overflow de página |
| `390×844` | ✅ Sin overflow de página; drawer y foco probados |
| `430×932` | ✅ Sin overflow de página |
| `844×390` | ✅ Sin overflow; navegación con scroll interno y logout fijo |

Resultado: **40/40 comprobaciones de página** sin desbordamiento horizontal de página y sin elementos problemáticos fuera de un contenedor desplazable.

### Interacciones del menú

| Prueba | Resultado |
|---|---|
| Abrir con hamburguesa | ✅ `aria-expanded="true"`, overlay visible, foco en la X |
| Cerrar con X | ✅ |
| Cerrar tocando el overlay | ✅ |
| Cerrar con `Escape` | ✅ Foco devuelto a la hamburguesa |
| Cerrar eligiendo un enlace | ✅ Navegación correcta y drawer cerrado |
| Foco atrapado hacia adelante y atrás | ✅ |
| Bloqueo y restauración del scroll | ✅ |
| Logout real desde el drawer | ✅ Limpia token/usuario y vuelve a `index.html` |

### Portal docente

La contraseña real de `profesor3` no se conoce, así que la vista se probó interceptando `GET /api/auth/me` con un usuario `teacher` de prueba.

- Probado en `320×568`, `390×844`, `430×932`, `844×390` y `1440×900`.
- 5 entradas de menú: Inicio y 4 secciones deshabilitadas.
- Las 4 secciones deshabilitadas se renderizan como `<span aria-disabled="true">` sin `href` y no reciben foco.
- El logout queda visible en el drawer en todos los tamaños.
- Sin overflow horizontal en móvil ni en escritorio.

### Login

- Probado en `320×568`, `390×844`, `430×932` y `844×390`.
- Sin overflow horizontal.
- Campos a `16px` en móvil (`identifier` y `password`).

### Escritorio

- `1440×900` en las 8 vistas del alumno y en el portal docente.
- Sidebar visible de `240px`, hamburguesa oculta, logout visible y sin overflow horizontal.
- La adaptación móvil no alteró la disposición de escritorio.

### Comprobaciones finales

- `node --check selerium-frontend/src/js/shared/sidebar.js` ✅
- `git diff --check` ✅
- Sin cambios en `.env`, usuarios de Firestore ni backend.

## 📁 Archivos modificados

Rutas relativas a `selerium-frontend/`.

| Grupo | Archivos | Responsabilidad |
|---|---|---|
| Núcleo compartido | `src/js/shared/sidebar.js`, `src/assets/styles/navigation.css`, `src/assets/styles/login.css` | Drawer, accesibilidad, topbar, avisos de scroll, inputs móviles. |
| HTML del alumno | `Templates/Alumnos/horario.html`, `Templates/Alumnos/calendario.html`, `Templates/Alumnos/calificaciones.html` | Avisos de scroll y clase de la búsqueda de calificaciones. |
| CSS del alumno | `inicio.css`, `horario.css`, `calendario.css`, `tareas.css`, `clases.css`, `calificaciones.css`, `biblioteca.css`, `comunicacion.css` | Reflujo y tablas desplazables de las 8 vistas. |
| CSS del profesor | `src/assets/styles/Profesores/inicio.css` | Hero, contenido y acciones del portal docente. |

## 🚧 Pendientes y observaciones

- `horario`, `calendario` y `comunicacion` siguen usando datos estáticos; la adaptación fue solo visual.
- Conviene repetir una prueba en dispositivos físicos (iOS Safari y Android Chrome) para validar safe areas, `100dvh` y el teclado en pantalla.
- Cuando se conozca la contraseña real de `profesor3`, repetir el smoke test del portal docente sin interceptar `/api/auth/me`.
- En landscape de `844×390` la navegación del drawer hace scroll interno; es intencional para mantener el logout siempre visible.
