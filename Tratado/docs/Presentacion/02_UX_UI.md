# 02 · UX / UI

> **Idea central:** Selerium busca sentirse como un campus institucional: claro, ordenado y humano. La interfaz prioriza que el alumno encuentre rápido sus tareas y que el profesor no tenga que adivinar dónde está cada cosa.

---

## 1. Objetivos de experiencia

| Objetivo | Cómo se traduce en la interfaz |
|---|---|
| Reducir carga cognitiva | Menú lateral fijo, jerarquía visual clara, una acción principal por pantalla. |
| Dar contexto | *Breadcrumb*, títulos con voz humana, tarjetas de resumen y estados vacíos explicativos. |
| Evitar errores | Validación en formularios, mensajes de estado, confirmaciones antes de acciones destructivas. |
| Ser confiable | Lenguaje institucional, aviso de privacidad, soporte visible, sesión protegida. |
| Funcionar en móvil | Menú deslizante, tablas con scroll horizontal, layouts que colapsan a una columna. |
| Ser accesible | HTML semántico, `aria-live`, foco visible, navegación por teclado y `prefers-reduced-motion`. |

### Lo que sí es una decisión de UX y lo que no

- **Sí:** la estructura de navegación, la jerarquía de tareas, el flujo de activación, los estados de carga y el comportamiento móvil.
- **No:** los datos de ejemplo de biblioteca, calificaciones, calendario y comunicación. Son prototipos visuales para mostrar la dirección del producto.

> Si preguntan por investigación con usuarios: sé honesto. No hay un estudio formal documentado en el repositorio. El diseño se apoyó en el contexto académico, en las necesidades del equipo y en iteraciones sobre las pantallas.

---

## 2. Usuarios y viajes

### 2.1 Alumno

**Objetivo:** saber qué hacer hoy y entregar sin fricción.

```mermaid
journey
    title Viaje del alumno
    section Entrar
      Abre el campus: 3
      Inicia sesión con correo o matrícula: 4
      Primer acceso: activa su cuenta: 3
    section Organizarse
      Ve su inicio y sus clases: 4
      Revisa tareas pendientes: 5
    section Entregar
      Abre el detalle de una tarea: 4
      Selecciona el archivo: 3
      Confirma la entrega: 4
      Ve el estado y la calificación: 5
```

**Puntos de dolor que ataca la interfaz**

- No saber qué tarea es prioritaria → lista ordenada por fecha y contador de pendientes.
- No saber si ya entregó → estado visible y enlace a "Mi entrega".
- No saber si el archivo se subió → feedback de carga, mensaje de éxito y metadatos.
- Perderse en el menú → sidebarcanónico con sección activa.

### 2.2 Profesor

**Objetivo:** administrar sus cursos y revisar entregas sin mezclar cursos ajenos.

El backend ya soporta este viaje, pero **la interfaz docente todavía no**. El portal actual muestra una bienvenida real y un aviso de "Módulo en construcción"; los enlaces de cursos, tareas, biblioteca y mensajes están deshabilitados.

**Viaje deseado (siguiente fase):**

1. Entrar al portal docente.
2. Ver sus cursos (solo los que imparte).
3. Crear una tarea con fecha y calificación máxima.
4. Ver entregas de sus alumnos.
5. Calificar con comentario.
6. Subir un recurso a la biblioteca del curso.

> En la presentación, separa claramente "lo que el backend ya permite" de "lo que la interfaz docente ya muestra".

---

## 3. Arquitectura de información

### Menú del alumno

| Orden | Sección | Estado |
|---|---|---|
| 1 | Inicio | Parcial (saludo real) |
| 2 | Horario | Prototipo |
| 3 | Calendario | Prototipo |
| 4 | Tareas pendientes | **Conectado** |
| 5 | Clases | **Conectado** |
| 6 | Calificaciones | Prototipo |
| 7 | Biblioteca | Prototipo |
| 8 | Comunicación | Prototipo |

### Menú del profesor

| Orden | Sección | Estado |
|---|---|---|
| 1 | Inicio | **Conectado** (bienvenida) |
| 2 | Mis cursos | Deshabilitado |
| 3 | Tareas y entregas | Deshabilitado |
| 4 | Biblioteca | Deshabilitado |
| 5 | Mensajes | Deshabilitado |

### Decisiones de navegación

- **Menú lateral persistente** en escritorio; se puede contraer a iconos.
- **Drawer** en móvil o en pantallas bajas, con overlay, cierre con `Escape` y foco atrapado.
- **Enlace activo** calculado por nombre de archivo (`inicio.html`, `tareas.html`, etc.).
- **Logout siempre visible** al pie del menú.
- **Elementos no disponibles** se renderizan como `<span>` con `aria-disabled="true"`, no como enlaces rotos.

---

## 4. Sistema de diseño

### 4.1 Paleta institucional

Los colores viven en `src/assets/styles/global.css` y se reutilizan en las vistas.

| Token | Hex | Uso |
|---|---|---|
| `--fondo` | `#F5F6FA` | Fondo general del campus. |
| `--blanco` | `#FFFFFF` | Tarjetas, paneles, formularios. |
| `--azul-oscuro` | `#0F172A` | Sidebar, textos de máximo contraste, *theme color*. |
| `--azul` | `#3159D7` | Acción principal, enlaces, foco. |
| `--azul-hover` | `#2143B3` | Hover de acciones. |
| `--azul-claro` | `#EDF2FF` | Fondos suaves, *badges*, estados seleccionados. |
| `--azul-panel` | `#243254` | Panel lateral secundario. |
| `--texto` | `#1E293B` | Texto principal. |
| `--texto-secundario` | `#64748B` | Texto de apoyo. |
| `--borde` | `#E6E9F0` | Bordes y separadores. |
| `--morado` | `#8056D9` | Acento, foco alternativo, estados especiales. |
| `--morado-claro` | `#F2EDFA` | Fondos de acento. |
| `--dorado` | `#E8CC89` | Detalles institucionales. |
| `--dorado-oscuro` | `#A8791F` | Texto sobre dorado claro. |
| `--dorado-claro` | `#FBF3DD` | Fondos de aviso. |
| `--verde` | `#32816B` | Éxito, confirmaciones. |
| `--verde-claro` | `#EAF5F0` | Fondo de éxito. |
| `--error` | `#EF4444` | Errores. |
| `--error-fondo` | `#FEF2F2` | Fondo de error. |

**Lectura de la paleta:** azul para confianza y acción; dorado para el tono institucional; morado como acento de la marca; verde para confirmar; rojo solo para errores. No se usa una paleta estridente porque el contexto es académico y de uso diario.

### 4.2 Tipografía

- **Inter** para interfaz, títulos, botones y datos. Es una sans-serif legible en pantalla.
- **Lora** para el mensaje de bienvenida del login. Aporta un tono humano/institucional sin recargar el resto.
- Pesos usados: 400, 500, 600, 700.
- Tamaños fluidos en el login (`clamp(26px, 2.2vw, 32px)`) para que el título no se rompa en móvil.

### 4.3 Forma y profundidad

- Bordes redondeados en tarjetas, botones, inputs y modales (radio aproximado de 6–20 px según el componente).
- Sombras suaves y localizadas; no se abusa de elevación.
- Fondos claros con separadores de bajo contraste para que el contenido respire.
- Iconografía SVG inline, con `aria-hidden="true"` cuando es decorativa.

### 4.4 Componentes reutilizables

| Componente | Dónde vive | Comportamiento |
|---|---|---|
| Sidebar canónico | `src/js/shared/sidebar.js` + `navigation.css` | Genera el menú, marca activo, colapsa, drawer móvil. |
| Toasts | `src/js/shared/ui.js` | Notificaciones no bloqueantes, con tipos (`info`, `success`, `error`). |
| Confirmación | `src/js/shared/ui.js` | Reemplaza `window.confirm` con diálogo accesible. |
| Botón con carga | `src/js/shared/ui.js` | `setButtonLoading` evita dobles envíos. |
| Modales | `src/js/shared/ui.js` + `ui.css` | Apertura/cierre, `Escape`, clic en fondo, foco atrapado. |
| Skeletons | Vistas de tareas/clases | Muestran la forma del contenido mientras carga. |
| Barra de progreso global | `src/services/api.js` | Se activa con cada petición y se apaga al terminar. |
| Estados vacíos | Vistas | Explican qué pasa y qué hacer, en lugar de dejar un hueco. |

---

## 5. Pantallas principales

### 5.1 Login (`index.html`)

**Composición**

- Layout de dos columnas: `6.5fr` para el mensaje institucional y `7.5fr` para el acceso.
- Columna izquierda: logo, frase "Cada día, un paso más cerca de tu futuro", ciclo escolar y lema.
- Columna derecha: formulario con correo o matrícula, contraseña, ojo para mostrar/ocultar, "Recordar mi cuenta", enlace de recuperación y botón principal.
- **Ojo con la demo:** "Recordar mi cuenta" y "¿Olvidaste tu contraseña?" son *placeholders visuales*. El checkbox no tiene lógica y el enlace apunta a `#recuperar` sin manejador; no hay recuperación real. No los presentes como funciones activas.
- Tarjeta de activación para estudiantes/docentes de nuevo ingreso.
- Aviso de seguridad y enlace a privacidad.
- Modales de privacidad y soporte.

**Decisiones**

- El identificador acepta **correo o matrícula** para reducir fricción.
- El botón de mostrar contraseña cambia `aria-label` e icono.
- El estado se anuncia en `role="status"`.
- En móvil (`max-width: 900px`) el layout pasa a una columna.
- Al volver con Atrás/Adelante, el formulario se limpia y el botón se desbloquea (fix de bfcache).

**Qué decir:** "El login no solo valida: también distingue si la cuenta necesita activación y redirige según el rol. La pantalla está pensada para que un alumno de nuevo ingreso entienda que primero debe activar su cuenta."

### 5.2 Activación (`Templates/registro.html`)

- Se llega desde el login cuando `requiresActivation=true`.
- El correo viene precargado y bloqueado desde `sessionStorage`.
- La contraseña se valida en vivo con cinco reglas: longitud 8–16, mayúscula, minúscula, número y carácter especial.
- El botón permanece deshabilitado hasta cumplir todas.
- Al activar, se borran las claves temporales y se vuelve al login.

**Matiz técnico:** el backend acepta contraseñas de 8 a 128 caracteres; el frontend es más estricto (8–16 + complejidad). Es una decisión de UX/seguridad de la interfaz, no una regla del backend.

### 5.3 Inicio del alumno (`Templates/Alumnos/inicio.html`)

- Sidebar + topbar con búsqueda y perfil.
- Saludo personalizado con el nombre real (`Bienvenido(a), ...`).
- Tarjetas de resumen, cursos y actividad reciente.
- La búsqueda global todavía no está conectada: muestra un toast informativo.

**Estado:** parcial. La estructura y el saludo son reales; los datos de las tarjetas son de ejemplo.

### 5.4 Tareas pendientes (`Templates/Alumnos/tareas.html`)

**La pantalla más importante del flujo conectado.**

- Cabecera con título humano: "Cada entrega, un avance".
- Tres estadísticas: pendientes, calificadas, entregadas.
- Lista de tareas a la izquierda; detalle a la derecha.
- Filtros por asignatura y fecha.
- Skeletons mientras carga.
- Detalle con curso, título, profesor, fecha límite, instrucciones, material adjunto, entrega previa y formulario de subida.
- El archivo se valida en cliente (10 MB) y en servidor (MIME, extensión, magic bytes).
- Estados: pendiente, vencida, entregada, tardía, calificada.
- Enlace "Consultar" lleva a Comunicación (prototipo).

**Decisiones**

- Lista + detalle en la misma pantalla: evita perder el contexto.
- La fecha límite se muestra como dato principal.
- Si ya hay entrega, se muestra el archivo y se permite reemplazarlo.
- Los mensajes de error son específicos ("El archivo supera...", "No estás inscrito...").

### 5.5 Clases (`Templates/Alumnos/clases.html`)

- Tarjetas de cursos reales del alumno.
- Contador de clases, filtros "Todas / Favoritas".
- Favoritos locales (no persisten).
- Portadas por asignatura.
- Estado vacío si no hay cursos.

**Estado:** conectado a `GET /api/cursos`; favoritos son una mejora local.

### 5.6 Biblioteca (`Templates/Alumnos/biblioteca.html`)

- Grid de libros/recursos.
- Búsqueda, filtro por materia y formato.
- Botón de guardado local.
- Mensaje que aclara que los documentos son ejemplos.

**Estado:** prototipo. El backend ya tiene `/api/biblioteca`, pero esta vista no lo consume.

### 5.7 Calificaciones (`Templates/Alumnos/calificaciones.html`)

- Tabla de asignaturas, notas y promedio.
- Filtro de búsqueda.
- Botón de descarga y estados informativos.

**Estado:** prototipo. El backend ya calcula el historial en `GET /api/calificaciones`.

### 5.8 Calendario y horario

- **Calendario:** filtros por tipo de evento, vista mensual y recordatorios. La creación de recordatorios no está conectada.
- **Horario:** tabla semanal estática, con desplazamiento horizontal y primera columna fija en móvil. Tiene estilos de impresión.

### 5.9 Comunicación (`Templates/Alumnos/comunicacion.html`)

- Lista de contactos/conversaciones.
- Hilo de mensajes con `role="log"` y `aria-live="polite"`.
- Formulario que agrega mensajes solo en memoria.
- Botones de "nueva consulta" y "solicitar tutoría" con avisos.

**Estado:** prototipo. No hay chat persistente ni endpoints de mensajes.

### 5.10 Portal docente (`Templates/Profesores/inicio.html`)

- Sidebar con menú docente.
- Bienvenida real con nombre y rol.
- Aviso explícito: "Módulo en construcción".
- Botón de cerrar sesión.

**Estado:** parcial. Es honesto: no simula funcionalidad que no existe.

---

## 6. Responsive y adaptación móvil

### Puntos de corte observados

| Breakpoint | Qué ocurre |
|---|---|
| `1200px` | Varias vistas reducen columnas o tamaños de tarjetas. |
| `1150px` | Tareas y calendario ajustan el layout de dos columnas. |
| `1000px` | Inicio, horario y dashboard reorganizan bloques. |
| `900px` | Login a una columna; sidebar se convierte en drawer; comunicación cambia. |
| `850px` | Registro/activación a una columna. |
| `760px` | Vistas del alumno pasan a una columna; tablas se desplazan. |
| `520px` de alto | El sidebar también se vuelve drawer en pantallas bajas. |
| `480px` | Ajustes finos de tipografía y espaciado. |

### Comportamiento del menú

- En escritorio: sidebar visible, colapsable a iconos; la preferencia se guarda en `localStorage`.
- En móvil o altura menor a 520 px: botón hamburguesa en la topbar, overlay, drawer, cierre con `Escape`, clic fuera o botón de cerrar.
- El foco se mueve al botón de cerrar al abrir y se devuelve al elemento anterior al cerrar.
- El `body` se bloquea con `sidebar-open` para que el fondo no haga scroll.

### Tablas

- Horario, calendario y calificaciones usan scroll horizontal en pantallas pequeñas.
- La primera columna se mantiene fija cuando corresponde.
- Horario tiene `@media print` para imprimirse.

---

## 7. Accesibilidad

| Práctica | Implementación |
|---|---|
| HTML semántico | `header`, `nav`, `main`, `section`, `aside`, `footer`, formularios con `label`. |
| Foco visible | `:focus-visible` con contorno de 3 px en morado/azul. |
| Estados anunciados | `role="status"`, `aria-live="polite"`, `aria-busy`. |
| Modales | `role="dialog"`, `aria-modal`, foco atrapado, cierre con `Escape`. |
| Drawer | `role="dialog"` solo cuando está abierto; `aria-expanded` en el botón. |
| Iconos | `aria-hidden="true"` si son decorativos; `aria-label` en botones icónicos. |
| Movimiento | `@media (prefers-reduced-motion: reduce)` desactiva animaciones. |
| Texto solo para lectores | Clase `.sr-only`. |
| Contraste | Paleta de alto contraste para texto principal; fondos claros para contenido. |

**Limitaciones honestas**

- No hay auditoría formal con axe/Lighthouse documentada.
- No hay *skip link* al contenido principal.
- Algunos textos de ejemplo y botones de prototipo no tienen flujo completo.
- Las tablas anchas siguen siendo un reto en móvil, aunque tengan scroll.

---

## 8. Microcopy y tono

El tono es **cercano pero institucional**. Se evita el lenguaje técnico en la interfaz del alumno.

| Lugar | Texto |
|---|---|
| Login | "Cada día, un paso más cerca de tu futuro." |
| Login | "Ingresa tus credenciales institucionales." |
| Tareas | "Cada entrega, un avance." |
| Tareas | "Prioriza tus tareas, revisa las instrucciones y comparte tu trabajo." |
| Éxito | "Tarea entregada y archivo almacenado correctamente." |
| Error | "El archivo supera el límite de 10 MB." |
| Vacío | "No hay tareas pendientes por ahora." |
| Docente | "Tu sesión ya está conectada al backend. La gestión de cursos... se habilitará en la siguiente fase." |

**Decisión:** los mensajes explican qué pasó y qué hacer, no solo "Error 400".

---

## 9. Qué mejorar en UX/UI (siguiente fase)

1. **Conectar las pantallas que ya tienen backend**: biblioteca, calificaciones y parte de inicio.
2. **Completar el portal docente**: cursos, tareas, entregas y biblioteca.
3. **Unificar tokens de diseño**: hoy hay variables duplicadas entre `global.css`, `login.css` y estilos de vista.
4. **Reducir duplicación de HTML**: el sidebar se genera por JS, pero las topbars y layouts se repiten.
5. **Estados vacíos y de error reales** en todas las vistas, no solo en tareas/clases.
6. **Auditoría de accesibilidad** con teclado, lector de pantalla y axe.
7. **Pruebas de usabilidad** con 3–5 alumnos y 2 profesores.
8. **Persistencia de favoritos y preferencias** (hoy son locales).
9. **Modo oscuro** solo si se decide como requisito; no está implementado.
10. **Internacionalización** no está implementada; todo está en español.

---

## 10. Cómo explicarlo en 30 segundos

> "La UX se apoya en un menú lateral claro, una paleta institucional y pantallas que priorizan la tarea del momento. El alumno ve sus tareas en una lista con detalle al lado, con estados de carga, error y entrega. El diseño es responsive: en móvil el menú se vuelve un drawer y las tablas se desplazan. También cuidamos accesibilidad: foco visible, modales con foco atrapado, `aria-live` y respeto a `prefers-reduced-motion`. Lo que falta es conectar más pantallas y completar el portal docente."

## 11. Preguntas probables del profesor

**¿Por qué no hay modo oscuro?**
No era un requisito del MVP. La paleta y los tokens están centralizados, así que se podría añadir después con una capa de variables.

**¿Por qué el menú del profesor tiene cosas deshabilitadas?**
Porque preferimos no simular módulos que aún no existen. El backend ya tiene endpoints; la interfaz docente es la siguiente fase.

**¿Cómo se adapta a móvil?**
Con breakpoints en 900 px y 760 px principalmente, drawer con foco atrapado, tablas con scroll y layouts de una columna.

**¿Hicieron pruebas con usuarios?**
No hay un estudio formal documentado. Sí hay iteración sobre las pantallas y pruebas manuales del flujo conectado.

**¿Qué pantalla es la más importante?**
Tareas pendientes: es donde el alumno pasa de "ver" a "hacer" y donde se conectan lista, detalle, archivo, estados y descarga firmada.

---

## 12. Enlaces

- Anterior: [`01_Vision_General_y_Arquitectura.md`](01_Vision_General_y_Arquitectura.md)
- Siguiente: [`03_Frontend.md`](03_Frontend.md)
- Guion de demo: [`08_Guion_de_Demo_y_Preguntas.md`](08_Guion_de_Demo_y_Preguntas.md)
