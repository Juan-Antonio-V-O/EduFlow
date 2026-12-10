# 01 · Visión general y arquitectura

> **Idea central:** Selerium es una plataforma académica con un frontend estático, una API REST en Express y datos en Firestore. La seguridad se apoya en JWT, reglas de rol/propiedad/inscripción y URLs firmadas para archivos.

---

## 1. Qué es EduFlow / Selerium

**EduFlow** es el nombre del repositorio y del proyecto académico. **Selerium** es el nombre del producto que ve el usuario: el campus virtual.

La plataforma busca resolver un problema cotidiano de un colegio o bachillerato:

- El alumno necesita saber **qué tareas tiene**, cuándo vencen, qué entregó y qué calificación obtuvo.
- El profesor necesita **crear tareas**, recibir entregas, calificarlas y compartir recursos.
- La institución necesita que cada persona vea **solo lo que le corresponde**, con archivos protegidos y trazabilidad.

En lugar de repartir todo entre correos, carpetas y mensajes, Selerium centraliza el flujo en un solo campus:

| Necesidad | Módulo |
|---|---|
| Entrar de forma segura | Login / activación / sesión |
| Ver cursos | Clases / cursos |
| Ver y entregar tareas | Tareas / entregas |
| Consultar notas | Calificaciones |
| Compartir material | Biblioteca |
| Organizar el día | Horario / calendario |
| Comunicarse | Comunicación (prototipo) |

### Alcance real hoy

Selerium es un **MVP académico**, no un LMS completo. La base de autenticación, roles, cursos, tareas, entregas, calificaciones y biblioteca está implementada en el backend. El frontend conectado cubre el flujo principal del alumno (login, activación, tareas y clases); el resto de pantallas son prototipos visuales o están parcialmente conectadas.

---

## 2. Usuarios y roles

Selerium solo reconoce dos roles en el código:

| Rol | Valor técnico | Qué puede hacer |
|---|---|---|
| Estudiante | `student` | Ver sus cursos, ver tareas de cursos inscritos, entregar/reentregar archivos, ver sus calificaciones y recursos de sus cursos. |
| Profesor | `teacher` | Crear y administrar sus cursos, inscribir alumnos, crear/editar/borrar tareas de sus cursos, ver entregas, calificar y subir recursos. |

No existe hoy un rol `coordinator` ni `admin` en la autenticación. Hay carpetas vacías para `Coordinadores` y `Profesores` en el frontend, pero no un portal funcional. Si el profesor pregunta por coordinación, la respuesta honesta es: **el modelo actual es de dos roles; coordinación sería una siguiente fase**.

> El frontend usa la carpeta `Templates/Alumnos/` o `Templates/Profesores/` para redirigir según el rol. Eso es una ayuda de experiencia, **no** la seguridad real: la seguridad se aplica en el backend.

---

## 3. Arquitectura de alto nivel

```mermaid
flowchart LR
    U[Usuario<br/>navegador] -->|HTML/CSS/JS| F[Frontend estático<br/>selerium-frontend]
    F -->|HTTP JSON + JWT<br/>Authorization: Bearer| A[API REST<br/>Express 5]
    A -->|Firebase Admin SDK| D[(Firestore)]
    A -->|Firebase Admin SDK| FA[Firebase Auth<br/>crear/actualizar usuarios]
    A -->|driver local| L[Disco local<br/>selerium-backend/storage]
    A -->|FTPS explícito<br/>basic-ftp| V[vsftpd<br/>servidor de archivos]
    U -->|GET /files/...?exp&sig| A
    A -->|express.static| L
    A -->|FILES_STATIC_PATH| V
```

### Componentes

| Componente | Tecnología | Responsabilidad |
|---|---|---|
| Frontend | HTML5 + CSS3 + JavaScript vanilla | Vistas, navegación, formularios, sesión, llamadas a la API. |
| API | Node.js 20+ + Express 5 | Rutas, validación, autenticación, reglas de negocio, respuestas JSON. |
| Base de datos | Firebase Firestore | Usuarios, cursos, inscripciones, tareas, entregas y recursos. |
| Auth auxiliar | Firebase Auth | Crear/actualizar usuarios cuando es posible; el login real se valida contra el hash de Firestore. |
| Archivos | Driver local o FTPS | Guardar los binarios fuera de Firestore. |
| Descarga | Express `/files` + URL firmada | Servir archivos solo con enlace temporal válido. |
| Tests | `node:test` | 49 pruebas unitarias y HTTP con mock/temporal. |

### Lo que **no** hay

- No hay React, Vue, Angular ni bundler.
- No hay servidor de sesiones ni cookies de sesión.
- No hay base SQL ni ORM.
- No hay WebSockets ni tiempo real.
- No hay CI/CD ni despliegue productivo formal.
- No hay envío de correos, recuperación de contraseña ni Google Workspace real (el botón dice "próximamente").

---

## 4. Por qué esta arquitectura

### 4.1 Frontend estático sin bundler

**Ventajas**

- Se entiende y se modifica sin conocer un framework.
- No hay build: se sirve la carpeta y funciona.
- Ideal para un equipo pequeño y para aprender los fundamentos.
- El navegador carga HTML, CSS y JS directamente.

**Costos**

- La lógica de vista se repite en varias páginas.
- No hay componentes reutilizables como en React.
- El estado global se maneja a mano con `sessionStorage`.
- Cada navegación es una recarga de página.

**Decisión:** priorizar velocidad de entrega y claridad sobre tooling. La modularización se hace con archivos JS compartidos (`session.js`, `api.js`, `auth-guard.js`, `sidebar.js`, `ui.js`).

### 4.2 Express por capas

El backend separa responsabilidades:

```
Ruta → Middleware → Controlador → Servicio → Firestore / Storage
```

- **Ruta**: define el método, la URL y qué middlewares aplican.
- **Middleware**: valida JWT, rol, cuerpo, archivo.
- **Controlador**: lee la petición, llama al servicio y responde JSON.
- **Servicio**: reglas de negocio (propiedad, inscripción, calificaciones, borrado lógico).
- **Config/Modelos/Validadores/Utils**: configuración, normalización, esquemas Zod, errores.

**Ventaja:** los controladores no saben de Firestore y los servicios no saben de HTTP. Eso facilita probar y cambiar piezas.

### 4.3 Firestore en lugar de SQL

**Ventajas**

- Documentos flexibles: un curso, una tarea o un recurso no requieren migraciones rígidas.
- Integración directa con Firebase.
- Consultas simples y rápidas para el volumen de un colegio.
- Permite crecer a tiempo real si se necesita.

**Costos**

- No hay joins: el backend enriquece tareas con curso/profesor haciendo consultas adicionales y cachés.
- Índices compuestos: el código evita algunos al consultar por un solo campo y filtrar en memoria.
- Consistencia multi-documento: no se usan transacciones en todos los flujos; hay compensaciones manuales (por ejemplo, borrar el archivo si Firestore falla).

**Decisión:** Firestore encaja con el MVP y con el equipo. Para producción grande se podría migrar a PostgreSQL, pero el diseño por servicios permitiría hacerlo sin reescribir los controladores.

### 4.4 JWT en lugar de sesiones en servidor

**Ventajas**

- API stateless: el servidor no guarda sesiones.
- Fácil de consumir desde el frontend estático y desde Postman.
- El token incluye `uid` y `role`, así el middleware autoriza sin consultar Firestore en cada petición.

**Costos**

- No hay revocación inmediata: si cambias el rol de un usuario, el token viejo conserva el rol hasta que expire (8 h por defecto).
- Hay que proteger el token en el navegador.
- No hay refresh token: al expirar, se vuelve a iniciar sesión.

**Decisión:** JWT HS256 con expiración de 8 h, emisor `selerium-backend`, guardado en `sessionStorage`.

### 4.5 FTPS en lugar de Firebase Storage

**Ventajas**

- Control institucional del servidor de archivos.
- Los binarios no se guardan en Firestore (límite de 1 MB por documento).
- El navegador nunca habla FTP: descarga por HTTP con URL firmada.

**Costos**

- Hay que operar vsftpd, certificados, puertos pasivos y permisos.
- El backend y el servidor FTP deben estar en la misma red o bien configurados.
- En producción, nginx o el backend deben validar la firma antes de servir la carpeta.

**Decisión:** driver intercambiable (`local` para desarrollo, `ftp` para la maqueta institucional, `s3` reservado). El controlador no sabe dónde termina el archivo.

---

## 5. Flujos de datos clave

### 5.1 Login

```mermaid
sequenceDiagram
    participant N as Navegador
    participant A as API Express
    participant F as Firestore
    N->>A: POST /api/auth/login {identifier, password}
    A->>A: Valida cuerpo y rate limit
    A->>F: Busca usuario por email o matrícula
    F-->>A: Documento users
    A->>A: bcrypt.compare(password, passwordHash)
    alt Cuenta no activada
        A-->>N: 200 {requiresActivation:true, data:{userId,...}}
        N->>N: Guarda activationUserId y va a registro.html
    else Credenciales válidas
        A->>A: Firma JWT (uid, role, 8h)
        A-->>N: 200 {token, tokenType, expiresIn, data:{user}}
        N->>N: sessionStorage: token + user
        N->>N: Redirige a Alumnos o Profesores
    end
```

### 5.2 Listar tareas del alumno

1. El navegador llama `GET /api/tareas` con `Authorization: Bearer <token>`.
2. El middleware verifica firma, emisor y expiración; deja `req.user = {uid, role, ...}`.
3. El servicio busca los cursos del alumno en `enrollments` y en arreglos heredados del curso.
4. Busca las tareas de esos cursos en `assignments` (en grupos de 30 por el límite de `in`).
5. Busca las entregas del alumno en `submissions`.
6. Combina todo y devuelve cada tarea con `submissionStatus`: `pending`, `overdue`, `submitted`, `late` o `graded`.

### 5.3 Entregar un archivo

1. `POST /api/tareas/entregar` con `multipart/form-data` (`tareaId` + `archivo`).
2. Middleware: JWT de alumno, Multer en memoria, MIME permitido, límite de 10 MB.
3. `fileContent.middleware.js` valida la firma real del archivo (*magic bytes*).
4. El servicio verifica que la tarea exista, no esté borrada y que el alumno esté inscrito.
5. `storage.save()` guarda el buffer:
   - local: escribe bajo `selerium-backend/storage/`;
   - FTP: conecta por FTPS, crea carpetas y sube el stream.
6. Firestore guarda la entrega con `storagePath`, URL canónica, MIME, tamaño y fecha.
7. La respuesta incluye una **URL firmada** (`?exp=...&sig=...`).
8. Si Firestore falla después de subir, el controlador borra el archivo huérfano.

### 5.4 Descargar un archivo

1. El frontend muestra un enlace con la URL firmada que devolvió la API.
2. El navegador hace `GET /files/...?exp=...&sig=...` (sin header `Authorization`).
3. `verificarFirmaArchivo` recalcula el HMAC de `"<ruta>\n<exp>"` y comprueba la expiración.
4. Si la firma es válida, `express.static` sirve el archivo.
5. Si falta, está alterada o expiró: `403 FILE_URL_INVALID` sin revelar si el archivo existe.

---

## 6. Estructura del repositorio

```
EduFlow/
├── README.md                     Visión general y arranque
├── index.html                    Redirección de entrada
├── configurar-ftps.sh            Configura vsftpd + certificado local
├── ftp-server.sh                 Arranque/estado del entorno FTPS
├── selerium-backend/
│   ├── index.js                  Punto de entrada HTTP
│   ├── src/
│   │   ├── app.js                Construcción de Express
│   │   ├── config/               Firebase, JWT, almacenamiento
│   │   ├── routes/               URLs y middlewares
│   │   ├── controllers/          Entrada/salida HTTP
│   │   ├── services/             Reglas de negocio
│   │   ├── middlewares/          Auth, archivos, subida
│   │   ├── models/               Usuario y normalización
│   │   ├── validators/           Esquemas Zod
│   │   ├── utils/                Errores, logger, serialización
│   │   └── services/storage/     Driver local/FTP, URLs firmadas
│   ├── tests/                    49 pruebas
│   ├── docs/                     Contratos API, AUTH, FTPS, etc.
│   └── scripts/                  Scripts históricos de datos
├── selerium-frontend/
│   ├── index.html                Login
│   ├── Templates/
│   │   ├── registro.html         Activación de cuenta
│   │   ├── Alumnos/              Vistas del alumno
│   │   └── Profesores/           Portal docente (parcial)
│   └── src/
│       ├── services/             session.js, api.js
│       ├── js/                   Vistas + shared/
│       └── assets/styles/        CSS por vista + global/navigation/ui
├── Tratado/                      Bitácoras y documentación de seguimiento
└── docs/Presentacion/            Este paquete
```

---

## 7. Modelo de datos (resumen)

| Colección | Documento | Campos principales |
|---|---|---|
| `users` | UID de Firebase Auth o ID generado | `name`, `email`, `matricula`, `role`, `passwordHash`, `isActivated`, timestamps |
| `courses` | ID autogenerado | `nombre`, `descripcion`, `coverUrl`, `profesorId`, `teacherId` (legado), `isDeleted`, timestamps |
| `enrollments` | ID autogenerado | `courseId`, `studentId`, `grade`, `attendance`, `isDeleted`, `enrolledBy`, timestamps |
| `assignments` | ID autogenerado | `courseId`, `teacherId`, `title`, `description`, `dueDate`, `maxScore`, `attachmentUrl`, `isDeleted`, timestamps |
| `submissions` | ID autogenerado | `assignmentId`, `studentId`, `fileUrl`, `storagePath`, `fileName`, `mimeType`, `size`, `submittedAt`, `grade`, `feedback`, `isLate`, `isDeleted` |
| `libraryResources` | ID autogenerado | `title`, `description`, `type`, `courseId`, `uploadedBy`, `fileUrl`, `storagePath`, `format`, `isDeleted`, timestamps |

Colecciones que aparecen en scripts pero **no tienen endpoints activos** en la API actual: `schedules`, `messages`, `calendarEvents`, `announcements`, `teacherProfiles`. Son parte de la visión, no del flujo conectado.

> El detalle completo está en [`04_Backend.md`](04_Backend.md).

---

## 8. Lo que está implementado y lo que falta

### Implementado y probado

- Login con correo o matrícula.
- Activación de cuentas creadas previamente.
- JWT con expiración, emisor y rol.
- Guard de sesión en el frontend, con logout y manejo de bfcache.
- CRUD de cursos con propiedad del profesor.
- Inscripciones y desinscripciones con borrado lógico.
- CRUD de tareas con propiedad del profesor.
- Entregas de alumnos con archivo, reentrega y borrado del archivo anterior.
- Calificación e historial de calificaciones.
- Biblioteca con archivo propio o enlace externo.
- Validación de archivos por MIME, extensión y *magic bytes*.
- Almacenamiento local y FTPS.
- URLs firmadas para descarga.
- 49 tests automatizados.

### Parcial o pendiente

- Portal docente: solo bienvenida; menús deshabilitados.
- Biblioteca, calificaciones, calendario, comunicación y horario del alumno: prototipos visuales.
- Búsqueda global: no conectada.
- Google Workspace: solo mensaje "próximamente".
- Recuperación de contraseña: no implementada.
- Notificaciones/correo: no implementadas.
- Despliegue productivo: no formalizado.
- Endurecimiento de seguridad: registro público de teacher, activación por UID, secretos versionados.

---

## 9. Números que conviene recordar

| Dato | Valor |
|---|---|
| Roles | 2 (`student`, `teacher`) |
| Módulos de rutas | 6 (`auth`, `cursos`, `tareas`, `entregas`, `calificaciones`, `biblioteca`) + `/files` |
| Colecciones principales | 6 |
| Vigencia del JWT | 8 h por defecto (`JWT_EXPIRES_IN`) |
| Algoritmo JWT | HS256 |
| Hash de contraseña | bcrypt, costo 10 |
| Límite de login | 20 intentos fallidos por 15 min por IP |
| Tamaño máximo de archivo | 10 MB por defecto |
| Vigencia de URL firmada | 1 h por defecto (`FILES_URL_TTL_SECONDS=3600`) |
| Tests | 49/49 al escribir este paquete |
| Prueba FTPS | 32/32 comprobaciones (15-nov-2026) |

---

## 10. Cómo explicarlo en 30 segundos

> "Selerium es un campus académico con frontend estático y backend Express. El alumno entra con correo o matrícula, recibe un JWT y ve solo sus cursos y tareas. El profesor administra sus propios cursos, tareas y calificaciones. Firestore guarda los datos y los archivos se guardan por un driver local o FTPS; el navegador los descarga por HTTP con una URL firmada temporal. La seguridad no está solo en la interfaz: el backend valida el token, el rol, la propiedad del curso y la inscripción del alumno en cada operación."

## 11. Cómo explicarlo en 2 minutos

1. **Problema:** tareas, entregas y materiales dispersos.
2. **Solución:** un campus con dos portales y un backend que centraliza reglas.
3. **Arquitectura:** frontend estático → API Express → Firestore; archivos → local/FTPS; descargas → `/files` firmado.
4. **Autenticación:** login por correo/matrícula, bcrypt, JWT de 8 h, activación en el primer acceso.
5. **Roles:** `student` y `teacher`; se validan en ruta y en servicio (propiedad/inscripción).
6. **Archivos:** Multer en memoria, validación MIME/extensión/magic bytes, driver intercambiable, URL firmada.
7. **Estado:** backend sólido; frontend conectado en login, activación, tareas y clases; el resto es prototipo o siguiente fase.
8. **Calidad:** 49 tests, prueba FTPS de extremo a extremo, documentación de contratos.

---

## 12. Enlaces

- Siguiente: [`02_UX_UI.md`](02_UX_UI.md)
- Backend en detalle: [`04_Backend.md`](04_Backend.md)
- Auth y roles: [`05_Autenticacion_y_Roles.md`](05_Autenticacion_y_Roles.md)
- Archivos y FTPS: [`06_FTP_y_Almacenamiento.md`](06_FTP_y_Almacenamiento.md)
- Demo: [`08_Guion_de_Demo_y_Preguntas.md`](08_Guion_de_Demo_y_Preguntas.md)
