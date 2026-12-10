# 09 · Contexto de equipo y chuleta

> **Para qué sirve este documento:** que cualquier integrante entienda en pocos minutos qué es Selerium, cómo está organizado, qué está terminado, qué falta y qué debe saber antes de tocar código o presentar.

---

## 1. Contexto del repositorio

| Dato | Valor |
|---|---|
| Repositorio | `EduFlow` |
| Producto | **Selerium** |
| Rama revisada | `pulido-ux-paso-2` |
| Commit base de esta documentación | `20e70b1` |
| Estado | MVP académico, no producción |
| Backend | Node.js 20+ / Express 5 / Firestore |
| Frontend | HTML + CSS + JavaScript vanilla, sin bundler |
| Tests | 49/49 pasando al escribir este paquete |
| Documentos nuevos | `docs/Presentacion/` (sin commitear al crear este paquete) |

---

## 2. Equipo y responsabilidades

Según la matriz del `Tratado`:

| Área | Integrantes | Responsabilidad |
|---|---|---|
| UX/UI | `@UXUI_Belen` | Flujos, sistema de diseño, prototipo, accesibilidad. |
| Frontend | `@FT1_Carmen`, `@FT2_Angel` | Vistas estáticas, sesión, API, navegación, componentes. |
| Backend | `@BK1_Miguel`, `@BK2_Antonio` | API, Firestore, auth, roles, archivos, tests. |

> Ajusta los nombres si el equipo cambió. Lo importante es que cada persona sepa qué parte puede explicar y qué parte no.

---

## 3. Mapa mental del proyecto

```text
Navegador
  │  HTML/CSS/JS estático
  ▼
Frontend (python3 -m http.server 5500)
  │  fetch + Authorization: Bearer <JWT>
  ▼
API Express (http://localhost:3000)
  ├── /api/auth          login, activación, perfil
  ├── /api/cursos        cursos e inscripciones
  ├── /api/tareas        tareas y entregas
  ├── /api/entregas      calificación
  ├── /api/calificaciones historial
  ├── /api/biblioteca    recursos
  └── /files             descarga con URL firmada
        │
        ├── Firestore (metadatos)
        └── Storage local o FTPS (binarios)
```

### Tres frases que resumen todo

1. **Frontend estático** → no hay build; se sirve la carpeta.
2. **Backend por capas** → ruta valida rol; servicio valida propiedad/inscripción.
3. **Archivos fuera de Firestore** → driver local/FTPS + URL firmada para descargar.

---

## 4. Estado por módulo

| Módulo | Estado | Nota |
|---|---|---|
| Login | **Implementado** | Correo o matrícula, bcrypt, JWT. |
| Activación | **Implementado** | Primer acceso, nueva contraseña. |
| Guard de sesión | **Implementado** | `/me`, roles, logout, bfcache. |
| Tareas del alumno | **Implementado** | Lista, detalle, entrega, reentrega, descarga. |
| Clases del alumno | **Implementado** | Cursos reales del alumno. |
| Inicio del alumno | **Parcial** | Saludo real; tarjetas de ejemplo. |
| Biblioteca | **Prototipo** | Backend listo; vista no conectada. |
| Calificaciones | **Prototipo** | Backend listo; vista no conectada. |
| Calendario | **Prototipo** | Sin endpoint activo. |
| Comunicación | **Prototipo** | Sin chat persistente. |
| Horario | **Prototipo** | Tabla estática. |
| Portal docente | **Parcial** | Bienvenida real; módulos deshabilitados. |
| API de cursos | **Implementado** | CRUD + inscripciones. |
| API de tareas | **Implementado** | CRUD + entregas + calificación. |
| API de biblioteca | **Implementado** | Archivo o enlace externo. |
| Almacenamiento local | **Implementado** | Driver por defecto en desarrollo. |
| FTPS | **Implementado y verificado** | 32/32 comprobaciones (15-nov-2026). |
| Tests | **Implementado** | 49/49. |
| Despliegue | **Pendiente** | Sin CI/CD, HTTPS ni nginx final. |

**Regla:** si no estás seguro del estado de una pantalla, busca si su JS llama a `SeleriumAPI`. Si no lo hace, es prototipo.

---

## 5. Autenticación en una página

### Flujo

```text
POST /api/auth/login { identifier, password }
  → buscar users por email o matrícula
  → si isActivated=false: devolver requiresActivation + userId
  → bcrypt.compare(password, passwordHash)
  → firmar JWT HS256 (uid, role, 8h, iss=selerium-backend)
  → devolver { token, tokenType, expiresIn, data.user }
```

### Dónde vive cada cosa

| Cosa | Archivo |
|---|---|
| Login/registro/activación | `src/services/auth.service.js` |
| Firma/verificación JWT | `src/services/token.service.js` |
| Middleware de rol | `src/middlewares/auth.middlewares.js` |
| Validación de entrada | `src/validators/auth.validators.js` |
| Configuración | `src/config/auth.config.js` |
| Sesión del navegador | `src/services/session.js` |
| Guard de páginas | `src/js/auth-guard.js` |

### Roles

| Rol | Valor | Puede |
|---|---|---|
| Alumno | `student` | Ver sus cursos/tareas, entregar, ver sus notas, descargar recursos de sus cursos. |
| Profesor | `teacher` | Administrar sus cursos, inscribir, crear tareas, calificar, subir recursos. |

No hay `admin` ni `coordinator` en el código.

### Reglas que no se deben romper

- El `uid` del alumno sale **del token**, nunca del body.
- El rol se valida en la ruta **y** la propiedad/inscripción en el servicio.
- `passwordHash` nunca se devuelve.
- El JWT no viaja en URLs de archivos.
- `JWT_SECRET` mínimo 32 caracteres.

---

## 6. Archivos en una página

```text
Subida:
  multipart → Multer memoria → MIME → extensión → magic bytes → storage.save
  → Firestore (storagePath, mimeType, size) → URL firmada

Descarga:
  <a href="/files/...?exp=...&sig=...">
  → verificar HMAC y expiración → express.static → archivo
```

| Concepto | Valor |
|---|---|
| Drivers | `local`, `ftp` (implementados); `s3` reservado. |
| Librería FTP | `basic-ftp` |
| FTPS | Explícito (`AUTH TLS`) |
| Límite | 10 MB por archivo |
| Firma | HMAC-SHA256 de `"<ruta>\n<exp>"` |
| Vigencia URL | 3600 s (1 h) |
| Sin firma | `403 FILE_URL_INVALID` |
| Validación | MIME + extensión + magic bytes |
| Antivirus | No implementado |

---

## 7. Números para recordar

| Dato | Valor |
|---|---|
| Roles | 2 |
| Módulos de rutas | 6 + `/files` |
| Colecciones principales | 6 |
| JWT | HS256, 8 h, issuer `selerium-backend` |
| bcrypt | Costo 10 |
| Rate limit login | 20 fallos / 15 min / IP |
| Archivo máximo | 10 MB |
| URL firmada | 1 h |
| Tests | 49 |
| Prueba FTPS | 32/32 |
| Node | 20+ |

---

## 8. Credenciales de demo (solo mock)

| Email | Matrícula | Rol | Contraseña | Estado |
|---|---|---|---|---|
| `alumno2@escuela.edu` | `A2024002` | `student` | `password123` | Activado |
| `profesor@escuela.edu` | `P2024001` | `teacher` | `password123` | Activado |
| `alumno@escuela.edu` | `A2024001` | `student` | `comodin123` | Requiere activación |

> Solo funcionan con `MOCK_MODE=true`. En modo real, usa las cuentas de Firestore.

---

## 9. Comandos de bolsillo

```bash
# Backend
cd selerium-backend
npm install
cp .env.example .env
npm run dev
npm test

# Secreto JWT
openssl rand -hex 32

# Frontend
cd selerium-frontend
python3 -m http.server 5500

# Salud
curl http://localhost:3000/

# FTPS
sudo ./configurar-ftps.sh
./ftp-server.sh start
./ftp-server.sh status
```

### Endpoints clave

```text
POST   /api/auth/login
POST   /api/auth/activate
GET    /api/auth/me
GET    /api/cursos
GET    /api/tareas
POST   /api/tareas/entregar
GET    /api/tareas/:id/mi-entrega
PATCH  /api/entregas/:id/calificar
GET    /api/calificaciones
GET    /api/biblioteca
GET    /files/...?exp=...&sig=...
```

---

## 10. Glosario

| Término | Qué es |
|---|---|
| **JWT** | Token firmado con `uid` y `role`; se envía en `Authorization: Bearer`. |
| **bcrypt** | Algoritmo de hash de contraseñas con *salt*. |
| **Firestore** | Base de datos de documentos de Firebase. |
| **Middleware** | Función que se ejecuta antes del controlador (auth, rol, validación). |
| **Driver** | Implementación intercambiable de almacenamiento (`local`, `ftp`). |
| **FTPS** | FTP sobre TLS explícito (`AUTH TLS`); no es SFTP. |
| **HMAC** | Firma con clave secreta; se usa para las URLs de descarga. |
| **URL firmada** | Enlace temporal con `exp` y `sig`; no lleva JWT. |
| **Magic bytes** | Primeros bytes del archivo; identifican el tipo real. |
| **CORS** | Política del navegador para llamadas entre orígenes. |
| **bfcache** | Caché de historial del navegador; puede restaurar páginas privadas. |
| **Mock mode** | Modo sin Firebase; solo auth simulada. |
| **Borrado lógico** | `isDeleted=true` en lugar de borrar el documento. |
| **Rate limit** | Límite de intentos por ventana de tiempo. |
| **IDOR** | Acceso a recursos ajenos cambiando un ID; se evita validando propiedad/inscripción. |

---

## 11. Riesgos conocidos y prioridad

| Prioridad | Riesgo | Plan |
|---|---|---|
| **Alta** | `serviceAccountKey.json` versionado en Git. | Rotar la clave, sacarla del índice y limpiar historial. |
| **Alta** | Token de GitHub embebido en el remoto. | Rotar el token y reconfigurar `origin`. |
| **Alta** | `POST /api/auth/register` público y acepta `role: teacher`. | Restringir a invitación/admin. |
| **Alta** | Activación por `userId` sin token de un solo uso; la rama de activación se evalúa antes de verificar la contraseña. | Token temporal firmado, de un solo uso, y verificar identidad antes de activar. |
| **Media** | JWT de 8 h sin revocación. | Refresh/revocación o sesiones en servidor. |
| **Media** | Rol dentro del JWT. | Tokens cortos o consulta de rol en acciones críticas. |
| **Media** | Login distingue “usuario no encontrado” de “contraseña incorrecta”. | Mensaje genérico. |
| **Media** | Sin MFA ni recuperación de contraseña. | Flujo de reset y 2FA para docentes. |
| **Media** | Sin HTTPS/Helmet ni despliegue formal. | nginx + TLS + Helmet + CI. |
| **Baja** | Sin antivirus en subidas. | ClamAV. |
| **Baja** | Sin tests de frontend. | Playwright/Cypress. |
| **Baja** | Scripts históricos con imports rotos. | Limpiar o mover a `scripts/legacy`. |

> No ocultes estos puntos. Un proyecto académico gana credibilidad cuando muestra que conoce sus límites.

---

## 12. Deuda de documentación

| Documento | Estado |
|---|---|
| `README.md` | Útil, pero dice que `serviceAccountKey.json` está ignorado; en realidad está trackeado. |
| `Tratado/00_EduFlow_Index/Autenticacion_y_Roles.md` | Vacío (0 líneas). |
| `Tratado/00_EduFlow_Index/Estrategia_Almacenamiento.md` | Vacío (0 líneas). |
| `selerium-backend/docs/*.md` | Contratos técnicos completos y vigentes. |
| `docs/Presentacion/*.md` | Este paquete; pendiente de commit. |
| Scripts de `selerium-backend/scripts/` | Históricos; varios importan `./firebase`, que no existe. No usarlos como seed sin revisión. |

---

## 13. Siguientes pasos recomendados

### Antes de publicar el repositorio

1. Rotar la clave de Firebase y el token de GitHub.
2. Sacar `serviceAccountKey.json` del índice y del historial.
3. Revisar `.gitignore` y confirmar que `.env` no está trackeado.
4. Restringir `register` y diseñar activación con token de un solo uso.
5. Añadir Helmet, HTTPS y `trust proxy` en producción.

### Producto

6. Conectar **biblioteca** del alumno a `/api/biblioteca`.
7. Conectar **calificaciones** a `/api/calificaciones`.
8. Completar **inicio** con datos reales.
9. Construir el **portal docente**: cursos, tareas, entregas, calificaciones y biblioteca.
10. Persistir favoritos y preferencias.

### Calidad

11. Tests de frontend con Playwright.
12. Test de integración FTPS en CI (contenedor o mock).
13. Auditoría de accesibilidad con axe.
14. Backups y monitoreo.
15. Documentar el despliegue.

---

## 14. Convenciones de trabajo

- **Ramas:** una por tema (`pulido-ux-paso-2`, `feature/...`). No trabajar directo en `main`.
- **Antes de commit:** `cd selerium-backend && npm test`.
- **Nunca commitear:** `.env`, `serviceAccountKey.json`, contraseñas, certificados privados.
- **Mensajes de commit:** en español, claros y en imperativo (“Añade…”, “Corrige…”).
- **Documentación:** si cambias un contrato de API, actualiza `selerium-backend/docs/` y este paquete.
- **Código:** seguir el estilo existente (comentarios en español, servicios sin `req`/`res`, errores con `ApiError`).

---

## 15. Chuleta de una página

```text
QUÉ ES
  Campus académico: cursos, tareas, entregas, notas, biblioteca.

STACK
  Frontend estático (HTML/CSS/JS) + API Express 5 + Firestore + local/FTPS.

ARRANCAR
  cd selerium-backend && npm install && npm run dev
  cd selerium-frontend && python3 -m http.server 5500

MODO MOCK
  MOCK_MODE=true, STORAGE_DRIVER=local
  alumno2@escuela.edu / password123
  profesor@escuela.edu / password123
  alumno@escuela.edu / comodin123 (activación)

AUTH
  Login → bcrypt → JWT HS256 8h → sessionStorage → Bearer.
  Rol en ruta + propiedad/inscripción en servicio.

ARCHIVOS
  Multipart → MIME/extensión/magic bytes → local/FTPS → URL HMAC 1h.
  Navegador nunca habla FTP.

NÚMEROS
  2 roles · 6 módulos · 49 tests · 10 MB · 1 h · 32/32 FTPS.

ESTADO
  Conectado: login, activación, guard, tareas, clases.
  Prototipo: biblioteca, calificaciones, calendario, comunicación, horario.
  Parcial: inicio y portal docente.

RIESGOS
  serviceAccountKey en Git · register público con teacher · activación por UID.

SIGUIENTE
  Seguridad → conectar biblioteca/calificaciones → portal docente → despliegue.
```

---

## 16. Cómo explicarlo en 30 segundos

> \"Selerium es un campus académico con frontend estático, API Express y Firestore. El alumno entra con correo o matrícula, recibe un JWT y ve sus cursos y tareas. El profesor administra sus cursos y calificaciones. Los archivos se guardan con un driver local o FTPS y se descargan por HTTP con URL firmada. La seguridad se aplica en el backend: rol en la ruta, propiedad e inscripción en el servicio. Hay 49 tests y el flujo FTPS se verificó completo. Falta conectar más pantallas y completar el portal docente.\"

## 17. Enlaces

- Anterior: [`08_Guion_de_Demo_y_Preguntas.md`](08_Guion_de_Demo_y_Preguntas.md)
- Índice: [`README.md`](README.md)
- Arquitectura: [`01_Vision_General_y_Arquitectura.md`](01_Vision_General_y_Arquitectura.md)
- Auth: [`05_Autenticacion_y_Roles.md`](05_Autenticacion_y_Roles.md)
- FTPS: [`06_FTP_y_Almacenamiento.md`](06_FTP_y_Almacenamiento.md)
- Puesta en marcha: [`07_Puesta_en_Marcha_y_Pruebas.md`](07_Puesta_en_Marcha_y_Pruebas.md)
