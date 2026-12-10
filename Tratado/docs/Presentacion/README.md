# Paquete de estudio y presentación — EduFlow / Selerium

> Documentación preparada para la presentación del **10 de diciembre de 2026** y para que el equipo tenga contexto completo del proyecto.
>
> Repositorio: `EduFlow` · Producto: **Selerium** · Rama revisada: `pulido-ux-paso-2` · Commit base: `20e70b1`.

---

## 1. Para qué sirve este paquete

El profesor pidió explicar el proyecto completo: **UX/UI, frontend, backend, cómo funciona y se conecta, qué necesita para correr, cómo se construyó el FTP y cómo funcionan la autenticación y la separación por roles**.

Estos documentos están pensados para tres usos:

1. **Estudiar**: entender el proyecto de punta a punta, con el código como fuente de verdad.
2. **Presentar**: tener un guion, respuestas y una demo que no dependa de la suerte.
3. **Dar contexto al equipo**: saber qué está terminado, qué es prototipo y qué sigue.

---

## 2. Cómo leerlo según el tiempo que tengas

| Tiempo | Ruta recomendada |
|---|---|
| **20–30 min** | Este README + [`01_Vision_General_y_Arquitectura.md`](01_Vision_General_y_Arquitectura.md) + [`09_Contexto_de_Equipo_y_Chuleta.md`](09_Contexto_de_Equipo_y_Chuleta.md) |
| **1–2 h** | 01 a 06, subrayando las ideas de "Cómo explicarlo en 30 segundos" |
| **Estudio completo** | Todos los documentos + ejecutar `npm test` + probar los comandos de [`07_Puesta_en_Marcha_y_Pruebas.md`](07_Puesta_en_Marcha_y_Pruebas.md) |
| **La noche anterior** | [`07_Puesta_en_Marcha_y_Pruebas.md`](07_Puesta_en_Marcha_y_Pruebas.md) + [`08_Guion_de_Demo_y_Preguntas.md`](08_Guion_de_Demo_y_Preguntas.md) |
| **Antes de entrar** | La checklist de la sección 7 de este archivo |

---

## 3. Mapa de documentos

| Archivo | Qué responde |
|---|---|
| [`01_Vision_General_y_Arquitectura.md`](01_Vision_General_y_Arquitectura.md) | Qué es Selerium, qué problema resuelve, arquitectura general, flujos de datos y estado real. |
| [`02_UX_UI.md`](02_UX_UI.md) | Decisiones de experiencia, sistema de diseño, pantallas, responsive y accesibilidad. |
| [`03_Frontend.md`](03_Frontend.md) | Cómo está construido el frontend, módulos JS, sesión, API, guard, navegación y limitaciones. |
| [`04_Backend.md`](04_Backend.md) | Express por capas, rutas, servicios, Firestore, errores, CORS, tests y conexión con el frontend. |
| [`05_Autenticacion_y_Roles.md`](05_Autenticacion_y_Roles.md) | Login, activación, JWT, bcrypt, permisos por rol, matriz de acceso y riesgos. |
| [`06_FTP_y_Almacenamiento.md`](06_FTP_y_Almacenamiento.md) | Cómo se guardan y descargan archivos, driver local/FTP, FTPS, URLs firmadas y validaciones. |
| [`07_Puesta_en_Marcha_y_Pruebas.md`](07_Puesta_en_Marcha_y_Pruebas.md) | Requisitos, `.env`, arranque, modos de demo, pruebas de autenticación y solución de problemas. |
| [`08_Guion_de_Demo_y_Preguntas.md`](08_Guion_de_Demo_y_Preguntas.md) | Guion minuto a minuto, qué mostrar, qué no mostrar, plan B y banco de preguntas. |
| [`09_Contexto_de_Equipo_y_Chuleta.md`](09_Contexto_de_Equipo_y_Chuleta.md) | Equipo, responsabilidades, estado por módulo, glosario, chuleta y siguientes pasos. |

---

## 4. Resumen del proyecto en 60 segundos

**Selerium** es una plataforma académica web para estudiantes y profesores. Centraliza cursos, tareas, entregas de archivos, calificaciones, biblioteca de recursos y comunicación.

La arquitectura es deliberadamente sencilla:

- **Frontend estático**: HTML, CSS y JavaScript sin framework ni bundler. Se sirve con cualquier servidor de archivos estáticos.
- **Backend REST**: Node.js + Express 5, organizado en rutas → controladores → servicios.
- **Datos**: Firebase Firestore (colecciones y documentos) y Firebase Auth solo como apoyo para crear/actualizar usuarios.
- **Autenticación**: login con correo o matrícula, contraseña verificada con **bcrypt** y sesión con **JWT HS256** de 8 horas.
- **Roles**: solo `student` y `teacher`. Se validan en la ruta (middleware) y otra vez en el servicio (propiedad del curso, inscripción del alumno).
- **Archivos**: se suben por `multipart/form-data`, se validan por MIME, extensión y *magic bytes*, y se guardan con un driver intercambiable: disco local o **FTPS**. El navegador nunca habla FTP: descarga por HTTP con **URLs firmadas** temporales.

**La idea que debe quedar clara:** el backend ya tiene una base sólida de autenticación, roles, cursos, tareas, entregas, calificaciones y biblioteca. El frontend conectado cubre login, activación, tareas y clases del alumno. Varias pantallas del alumno y el portal docente son todavía prototipos visuales; hay que decirlo con honestidad.

---

## 5. Estado real: implementado, parcial y prototipo

Convención usada en todos los documentos:

- **Implementado**: hay código de frontend y backend, endpoint real y flujo probado.
- **Parcial**: hay backend y/o parte del frontend, pero falta una pantalla, un caso de uso o persistencia real.
- **Prototipo**: la pantalla existe y se puede navegar, pero los datos son estáticos o locales; no llama al backend para ese módulo.

| Módulo | Estado | Detalle |
|---|---|---|
| Login | **Implementado** | `POST /api/auth/login`, JWT, redirección por rol. |
| Activación de cuenta | **Implementado** | Primer login → cambio de contraseña → `POST /api/auth/activate`. |
| Guard de sesión | **Implementado** | Valida `/api/auth/me`, protege carpetas por rol y maneja logout/bfcache. |
| Tareas del alumno | **Implementado** | Listado, detalle, entrega de archivo, reentrega y descarga firmada. |
| Clases del alumno | **Implementado** | Listado real de cursos en los que está inscrito. |
| Inicio del alumno | **Parcial** | Saluda con el nombre real; búsqueda global aún no conectada. |
| Biblioteca | **Prototipo** | Filtros y guardados locales; no consume `/api/biblioteca`. |
| Calificaciones | **Prototipo** | Tabla de ejemplo y botones informativos. |
| Calendario | **Prototipo** | Filtros visuales; creación de recordatorios no conectada. |
| Comunicación | **Prototipo** | Mensajes locales en la página; no hay chat persistente. |
| Horario | **Prototipo** | Tabla estática; sin endpoint de horarios activo. |
| Portal docente | **Parcial** | Login y bienvenida reales; menús de cursos/tareas/biblioteca deshabilitados. |
| API de cursos/inscripciones | **Implementado** | CRUD, inscripción y desinscripción con reglas de propiedad. |
| API de tareas/entregas/calificaciones | **Implementado** | CRUD, entrega, reentrega, calificación e historial. |
| API de biblioteca | **Implementado** | Subida de archivo o enlace externo, listado y borrado lógico. |
| Almacenamiento local | **Implementado** | Driver por defecto para desarrollo. |
| FTPS | **Implementado y verificado** | Flujo completo probado el 15-nov-2026 (32/32 comprobaciones). |
| Tests del backend | **Implementado** | `49/49` pruebas pasando al momento de escribir este paquete. |
| Despliegue en producción | **Pendiente** | No hay CI/CD, dominio, HTTPS ni configuración de nginx documentada como final. |

> **Regla de oro para la presentación:** no presentes un prototipo como si estuviera conectado. Es mejor decir "esta pantalla es visual, el backend ya existe y la conexión es el siguiente paso" que recibir una pregunta incómoda.

---

## 6. Tres modos de demo (elige antes de presentar)

| Modo | Qué permite | Qué NO permite | Cuándo usarlo |
|---|---|---|---|
| **A. Mock de autenticación** (`MOCK_MODE=true`) | Login, activación, JWT, 401/403, redirección por rol. | Cursos, tareas, biblioteca y `/api/auth/me` reales: la mayoría responde `503 FIRESTORE_UNAVAILABLE`. | Ensayo de autenticación o si no hay Firebase a la mano. |
| **B. Firebase real** (`MOCK_MODE=false`) | Todo el flujo: login, `/me`, cursos, tareas, entregas, calificaciones, biblioteca. | Necesita cuenta de servicio y datos sembrados. | Demo completa recomendada. |
| **C. Firebase real + FTPS** | Lo anterior + subida/descarga real por FTPS. | Necesita vsftpd, certificado y permisos locales. | Si quieres demostrar el almacenamiento en vivo. |

**Consejo:** para la prueba de autenticación de mañana, el modo A es suficiente y es el más resistente. Para la demo principal, usa modo B (y C solo si ya lo probaste en la misma máquina).

---

## 7. Checklist rápida para mañana

### La noche anterior

- [ ] `cd selerium-backend && npm test` → deben pasar las 49 pruebas.
- [ ] Elegir modo de demo (A, B o C) y dejarlo escrito.
- [ ] Verificar que el `.env` tiene `JWT_SECRET` de 32+ caracteres.
- [ ] Verificar que el backend arranca: `npm run dev`.
- [ ] Verificar que el frontend abre en `http://localhost:5500`.
- [ ] Probar login de alumno y de profesor.
- [ ] Probar un 401 (sin token) y un 403 (rol incorrecto).
- [ ] Tener capturas de respaldo de las pantallas conectadas.
- [ ] Cerrar sesiones y borrar tokens del navegador antes de empezar.

### 15 minutos antes

- [ ] Backend encendido y mostrando `Servidor de Selerium corriendo...`.
- [ ] Frontend encendido en el puerto 5500.
- [ ] Navegador con una pestaña limpia y zoom al 100 %.
- [ ] Terminal con fuente grande y sin rutas ni secretos visibles.
- [ ] Postman/curl listo con el login de alumno y el de profesor.
- [ ] Modo "No molestar" activado.
- [ ] Plan B listo: capturas o video corto por si falla la red/Firebase.

### No mostrar en pantalla

- `.env` con `JWT_SECRET`, contraseñas FTP o rutas privadas.
- `selerium-backend/src/config/serviceAccountKey.json`.
- El remoto de Git con credenciales embebidas.
- Tokens completos en pantalla (mejor mostrar solo el payload decodificado y truncar la firma).

---

## 8. Advertencias importantes (leer antes de la presentación)

1. **`MOCK_MODE=true` no es un modo de demo completo.** Solo autentica. Las rutas que necesitan Firestore devuelven `503 FIRESTORE_UNAVAILABLE`. El guard de sesión tolera ese 503 y deja entrar con los datos guardados, pero las pantallas de datos mostrarán error. No lo uses para presumir tareas o cursos.
2. **El portal docente está incompleto.** El login y la bienvenida funcionan; los módulos de cursos, tareas, biblioteca y mensajes están deshabilitados en el menú. El backend sí tiene endpoints para profesor, pero la interfaz no los consume todavía.
3. **El "registro" del frontend es activación, no alta libre.** `Templates/registro.html` espera un `activationUserId` que se guarda tras un primer login. No es un formulario de registro público.
4. **El endpoint `POST /api/auth/register` es público y permite elegir rol `teacher`.** Es un riesgo real para producción. En la demo no lo uses para crear profesores; si el profesor pregunta, reconócelo y explica que la siguiente fase debe restringirlo a invitación/administración.
5. **La activación no verifica la contraseña actual.** En modo real, si `isActivated=false`, el backend devuelve el `userId` antes de comparar con bcrypt. Cualquiera que conozca el correo o la matrícula de una cuenta pendiente podría fijar su contraseña. La mejora es un token de activación temporal, firmado y de un solo uso.
6. **Hay secretos versionados.** `selerium-backend/src/config/serviceAccountKey.json` está trackeado en Git y el remoto tiene un token embebido. No los muestres, no los copies a la documentación y roténalos antes de publicar el repositorio. Está detallado en [`09_Contexto_de_Equipo_y_Chuleta.md`](09_Contexto_de_Equipo_y_Chuleta.md).
7. **La rama actual tiene los documentos sin commitear.** Este paquete se creó en `docs/Presentacion/`; revísalo y commitéalo cuando estés conforme.

---

## 9. Documentación oficial que ya existe en el repo

Estos documentos son la referencia técnica original. Si hay contradicción, manda el código; si el código y el documento no coinciden, anótalo para actualizarlo.

- [`README.md`](../../README.md) — visión general, arranque, variables y tests.
- [`selerium-backend/docs/AUTH.md`](../../selerium-backend/docs/AUTH.md) — contrato de autenticación.
- [`selerium-backend/docs/API_PERFIL.md`](../../selerium-backend/docs/API_PERFIL.md) — perfil.
- [`selerium-backend/docs/API_CURSOS.md`](../../selerium-backend/docs/API_CURSOS.md) — cursos.
- [`selerium-backend/docs/API_INSCRIPCIONES.md`](../../selerium-backend/docs/API_INSCRIPCIONES.md) — inscripciones.
- [`selerium-backend/docs/API_TAREAS.md`](../../selerium-backend/docs/API_TAREAS.md) — tareas y calificaciones.
- [`selerium-backend/docs/API_BIBLIOTECA.md`](../../selerium-backend/docs/API_BIBLIOTECA.md) — biblioteca.
- [`selerium-backend/docs/ARCHIVOS.md`](../../selerium-backend/docs/ARCHIVOS.md) — URLs firmadas.
- [`selerium-backend/docs/FTPS.md`](../../selerium-backend/docs/FTPS.md) — operación de FTPS.
- [`selerium-backend/docs/openapi.yaml`](../../selerium-backend/docs/openapi.yaml) — contrato OpenAPI para Postman.

---

## 10. Frase de cierre sugerida

> "Selerium no es solo una maqueta: tiene autenticación real con JWT, separación de roles aplicada en el backend, reglas de propiedad e inscripción, almacenamiento de archivos con FTPS y URLs firmadas, y 49 pruebas automatizadas. Lo que falta es conectar más pantallas del frontend y completar el portal docente. Preferimos mostrar con claridad qué está listo y qué sigue, antes que prometer algo que todavía no funciona."
