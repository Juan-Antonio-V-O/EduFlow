# 08 · Guion de demo y preguntas

> **Objetivo:** explicar el proyecto completo en 10–15 minutos, mostrar lo que funciona sin exagerar y tener respuestas listas para las preguntas del profesor.

---

## 1. Antes de empezar

### Decide el alcance

| Si tienes… | Haz esto |
|---|---|
| **5 minutos** | Explica arquitectura + login de alumno/profesor + 401/403. Sin datos académicos. |
| **10 minutos** | Lo anterior + tareas/clases en modo real + tests. |
| **15 minutos** | Todo lo anterior + FTPS y URLs firmadas. |

### Comprueba la infraestructura

- [ ] Backend encendido y salud OK (`curl http://localhost:3000/`).
- [ ] Frontend en `http://localhost:5500`.
- [ ] Modo elegido: A (mock), B (Firebase) o C (Firebase + FTPS).
- [ ] Credenciales a mano.
- [ ] Pestaña limpia, zoom al 100 %.
- [ ] Terminal con fuente grande y sin secretos visibles.
- [ ] Capturas o video de respaldo.
- [ ] Modo “No molestar” activado.

### Qué no mostrar nunca

- `.env` con `JWT_SECRET`, contraseña FTP o rutas privadas.
- `selerium-backend/src/config/serviceAccountKey.json`.
- El remoto de Git con token embebido.
- Un JWT completo; muestra solo el payload decodificado y trunca la firma.
- La consola con errores internos o *stack traces*.

---

## 2. Guion de 12 minutos

### Minuto 0–1 · Encuadre

> “Selerium es un campus académico para alumnos y profesores. Centraliza cursos, tareas, entregas, calificaciones y materiales. Hoy les voy a mostrar qué está implementado, cómo se conecta y qué falta. Prefiero ser preciso: no todo lo que se ve en pantalla está conectado todavía.”

**Muestra:** login o la vista de inicio del alumno.

---

### Minuto 1–3 · Arquitectura

**Di:**

> “El frontend es HTML, CSS y JavaScript sin framework ni bundler. La API es Express 5 por capas: rutas, controladores y servicios. Firestore guarda los datos. Los archivos van a un driver local o FTPS. El navegador nunca habla FTP: descarga por HTTP con una URL firmada.”

**Muestra:** el diagrama de [`01_Vision_General_y_Arquitectura.md`](01_Vision_General_y_Arquitectura.md) o el árbol del repo.

**Si preguntan por qué:** velocidad de entrega, equipo pequeño, foco en fundamentos y cero build.

---

### Minuto 3–5 · UX/UI

**Di:**

> “La interfaz busca ser un campus claro: menú lateral, una acción principal por pantalla, estados de carga, error y vacío. El login acepta correo o matrícula. En móvil el menú se vuelve un drawer con foco atrapado y las tablas se desplazan. Cuidamos foco visible, `aria-live` y `prefers-reduced-motion`.”

**Muestra:**

1. Login en escritorio.
2. Redimensiona a móvil o usa DevTools (ancho < 900 px).
3. Abre el menú hamburguesa y ciérralo con `Escape`.

**No digas:** “hicimos pruebas con usuarios” si no hay un estudio documentado.

---

### Minuto 5–8 · Autenticación en vivo

**Modo A o B.**

1. Login de alumno activado:
   - `alumno2@escuela.edu` / `password123`
   - Muestra que entra a `Templates/Alumnos/`.
2. Abre DevTools → Application → Session Storage.
   - Muestra que hay `token` y `user`, **sin mostrar el token completo**.
3. En otra terminal, obtén el token y decodifica su payload:

```bash
TOKEN_ALUMNO=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"alumno2@escuela.edu","password":"password123"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

node -e '
const t = process.argv[1];
const p = JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString());
console.log({ uid: p.uid, role: p.role, iss: p.iss, exp: new Date(p.exp*1000).toISOString() });
' "$TOKEN_ALUMNO"
```

4. Cierra sesión y pulsa **Atrás**.
   - Debe volver al login, no a la vista privada.
5. Login de profesor:
   - `profesor@escuela.edu` / `password123`
   - Entra a `Templates/Profesores/`.
6. Cierra sesión.

**Di:**

> “El token se guarda en `sessionStorage`, no en `localStorage`: la sesión muere al cerrar la pestaña. Cada petición protegida envía `Authorization: Bearer`. El backend valida firma, emisor y expiración. El rol se comprueba en la ruta y otra vez en el servicio.”

---

### Minuto 8–10 · 401 y 403

**Sin token:**

```bash
curl -i http://localhost:3000/api/cursos
```

> “401: no hay identidad.”

**Rol incorrecto:**

```bash
curl -i -X POST http://localhost:3000/api/tareas \
  -H "Authorization: Bearer $TOKEN_ALUMNO" \
  -H 'Content-Type: application/json' \
  -d '{}'
```

> “403: hay identidad, pero el rol no permite esa acción. Y se comprueba antes del cuerpo: no importa que el JSON esté vacío.”

**Di:**

> “La seguridad no está en esconder el menú. Está en el backend.”

---

### Minuto 10–12 · Tareas, archivos y cierre

**Si estás en modo real:**

1. Entra a **Tareas pendientes**.
2. Muestra la lista, el detalle, la fecha límite y el estado.
3. Si hay una entrega, muestra el archivo y la URL firmada (sin el `sig` completo).
4. Entra a **Clases** y muestra los cursos reales.

**Si estás en modo mock:** no muestres tareas. Di:

> “En mock solo autenticamos. Las rutas de datos devuelven 503 porque no hay Firestore. Para la demo completa usaría Firebase real.”

**Cierre:**

> “El backend tiene autenticación, roles, cursos, tareas, entregas, calificaciones, biblioteca, almacenamiento FTPS con URLs firmadas y 49 pruebas. El frontend conectado cubre login, activación, tareas y clases. Lo que sigue es conectar biblioteca, calificaciones y el portal docente. No está desplegado en producción todavía.”

---

## 3. Demo técnica opcional (FTPS)

Solo si ya la probaste en esta máquina y el tiempo lo permite.

### Mostrar el flujo sin enseñar secretos

1. Muestra el `.env` **redactado**: `STORAGE_DRIVER=ftp`, `FTP_SECURE=true`, sin contraseña.
2. Sube un archivo desde Tareas.
3. Muestra en Firestore o en la respuesta:
   - `storagePath`: `tareas/<id>/<alumno>/<timestamp>_archivo.pdf`
   - `fileUrl` con `?exp=...&sig=...`
4. Abre la URL firmada: descarga `200`.
5. Altera un carácter de `sig`: `403 FILE_URL_INVALID`.
6. Muestra que la URL guardada en Firestore **no** tiene firma.

### Comando de verificación FTPS

```bash
openssl s_client -starttls ftp -connect 127.0.0.1:21 \
  -CAfile /etc/pki/tls/certs/selerium-ftp.crt
```

> “FTPS explícito con AUTH TLS. El certificado local es autofirmado; en producción sería uno real y `FTP_TLS_STRICT=true`.”

**Si falla:** no improvises. Cambia a driver local y explica que el diseño es intercambiable.

---

## 4. Plan B

| Falla… | Qué hacer |
|---|---|
| El backend no arranca | Muestra `npm test` (49/49) y las capturas. Explica la arquitectura con el código. |
| Firebase no responde | Cambia a `MOCK_MODE=true`, reinicia y haz la demo de auth. Di que los datos necesitan Firestore. |
| El frontend no carga | Abre las capturas/video. Revisa que estés sirviendo por HTTP, no `file://`. |
| FTPS falla | Cambia `STORAGE_DRIVER=local`, reinicia y explica el driver intercambiable. |
| El proyector no muestra bien | Aumenta zoom, usa fondo claro y fuente grande. |
| No hay red | Todo es local; no dependas de Google Fonts: la interfaz cae a la fuente del sistema. |
| Se acaba el tiempo | Salta UX/UI y FTPS; prioriza arquitectura, auth y estado real. |

---

## 5. Reparto si presenta el equipo

| Persona | Parte sugerida |
|---|---|
| UX/UI | Objetivos, sistema de diseño, responsive, accesibilidad. |
| Frontend 1 | Estructura estática, sesión, `api.js`, guard, tareas/clases. |
| Frontend 2 | Navegación, componentes compartidos, estados, prototipos. |
| Backend 1 | Express por capas, rutas, servicios, Firestore, tests. |
| Backend 2 | Auth, roles, archivos, FTPS, URLs firmadas, seguridad. |

**Consejo:** que cada persona responda solo su área. Si no sabe algo, decir “lo revisamos y te confirmamos” es mejor que inventar.

---

## 6. Frases para momentos incómodos

| Situación | Frase |
|---|---|
| Preguntan por una pantalla no conectada | “Es un prototipo visual. El backend ya tiene el endpoint; la conexión es la siguiente fase.” |
| Preguntan por el portal docente | “El login y la bienvenida son reales; los módulos están deshabilitados a propósito para no simular lo que no existe.” |
| Preguntan por seguridad | “Tenemos riesgos identificados: registro público de docentes, activación por UID y secretos versionados. Están en el plan de endurecimiento.” |
| Preguntan si es producción | “No. Es un MVP académico. Falta despliegue, HTTPS, backups, monitoreo y endurecimiento.” |
| No sabes una respuesta | “No lo tengo medido; lo reviso y te confirmo.” |
| Preguntan por React | “Elegimos estático por velocidad y simplicidad; el costo es más repetición y cero componentes.” |
| Preguntan por la base de datos | “Firestore por flexibilidad e integración con Firebase; el acceso está encapsulado en servicios.” |

---

## 7. Banco de preguntas

### Producto y alcance

**¿Qué problema resuelve Selerium?**
Centraliza el flujo académico: cursos, tareas, entregas, calificaciones y materiales, con acceso separado para alumno y profesor.

**¿Es un LMS completo?**
No. Es un MVP académico. Cubre el núcleo de tareas/entregas y la base de cursos/biblioteca; no tiene foros, videoclases, mensajería persistente ni analítica avanzada.

**¿Qué está realmente conectado?**
Login, activación, guard de sesión, tareas del alumno y clases del alumno. El resto son prototipos o están parcialmente conectados.

**¿Por qué el portal docente está incompleto?**
Por priorización: primero se aseguró el flujo del alumno y la base del backend. El backend docente ya existe; falta la interfaz.

### Arquitectura

**¿Por qué no usaron React/Vue?**
Velocidad, cero build y simplicidad para el equipo. El costo es más HTML repetido y ausencia de componentes.

**¿Por qué Firestore y no SQL?**
Documentos flexibles, integración con Firebase y consultas simples para el volumen del proyecto. El costo es no tener joins; el backend enriquece en consultas adicionales.

**¿Qué pasa si Firestore falla?**
Los servicios devuelven error uniforme; el cliente muestra el mensaje. En mock, `503 FIRESTORE_UNAVAILABLE`.

**¿Cómo escalaría?**
Frontend en CDN, API en contenedores, Firestore gestionado, archivos en S3/objeto, caché e índices. El diseño por servicios facilita el cambio.

**¿Hay transacciones?**
No en todos los flujos. Hay compensaciones, como borrar el archivo si Firestore falla. Es una mejora pendiente para operaciones críticas.

### Autenticación y roles

**¿Cómo funciona el login?**
Busca por correo o matrícula, verifica bcrypt y emite un JWT HS256 de 8 h con `uid` y `role`.

**¿Dónde se guarda el token?**
En `sessionStorage`; se pierde al cerrar la pestaña. No se usa `localStorage`.

**¿Qué pasa si el token expira?**
La API responde 401; el cliente limpia la sesión y vuelve al login. No hay refresh token.

**¿Se puede revocar un token?**
No inmediatamente. Un token válido sirve hasta expirar. Es una limitación conocida.

**¿Cómo se separan los roles?**
Tres capas: la interfaz redirige, la ruta exige rol con `verifyTokenAndRole`, y el servicio valida propiedad del curso/tarea o inscripción del alumno.

**¿Puede un alumno ver tareas de otro curso?**
No. El listado parte de sus inscripciones y el detalle vuelve a validar la inscripción.

**¿Puede un profesor calificar tareas de otro?**
No. El servicio verifica que la tarea pertenezca a un curso del que es dueño.

**¿Puede un alumno cambiar su rol?**
No. El rol es inmutable desde el perfil; solo se cambia en Firestore/administración.

**¿Por qué el registro es público?**
Es una decisión de MVP para facilitar altas. Reconocemos el riesgo: permite crear `teacher`. La siguiente fase debe restringirlo a invitación/administración.

**¿La activación es segura?**
No del todo. Hoy usa `userId` sin token de un solo uso y, además, la rama de activación se evalúa antes de verificar la contraseña: quien conozca el correo o la matrícula de una cuenta pendiente podría fijar su contraseña. Es un riesgo identificado; la mejora es un token temporal, firmado y de un solo uso.

**¿Usan Firebase Auth para el login?**
Se usa como apoyo para crear/actualizar usuarios, pero la fuente de verdad del login es el `passwordHash` de Firestore con bcrypt.

**¿Hay MFA o recuperación de contraseña?**
No. Están en la lista de mejoras.

### Archivos y FTPS

**¿Dónde se guardan los archivos?**
En disco local o en un servidor FTPS, según `STORAGE_DRIVER`. Firestore solo guarda metadatos.

**¿Por qué FTP y no Firebase Storage?**
Control institucional y práctica de servidor propio. El driver es intercambiable; migrar no obligaría a tocar los controladores.

**¿El navegador sube por FTP?**
No. Sube por HTTP `multipart/form-data`; el backend habla FTPS con el servidor de archivos.

**¿Qué es FTPS?**
FTP con TLS explícito (`AUTH TLS`). No es SFTP (SSH). Protege el tramo backend ↔ archivos.

**¿Cómo se protegen las descargas?**
Con URL firmada: HMAC-SHA256 de `ruta\nexp`, vigencia de 1 h y comparación con `timingSafeEqual`. Sin firma válida: 403.

**¿Qué pasa si alguien comparte la URL?**
Funciona hasta que expira. Es un enlace *bearer*; se puede acortar el TTL.

**¿Se validan los archivos?**
Sí: MIME, extensión y magic bytes. No es un antivirus; recomendamos ClamAV en producción.

**¿Qué pasa si Firestore falla después de subir?**
Se borra el archivo recién subido como compensación.

### Calidad y proceso

**¿Cuántos tests tienen?**
49 pruebas automatizadas con `node:test`. No tocan Firestore ni FTPS real.

**¿Hay tests de frontend?**
No automatizados. Sí pruebas manuales del flujo conectado.

**¿Cómo prueban los roles?**
Tests HTTP con tokens de alumno/profesor, más pruebas de validación y modelos.

**¿Qué es lo más frágil?**
Los prototipos visuales, la falta de despliegue y los secretos versionados. El flujo de auth y datos está cubierto por tests.

**¿Qué harían con dos semanas más?**
1. Rotar secretos y sacar la cuenta de servicio de Git.
2. Restringir registro y activación.
3. Conectar biblioteca/calificaciones.
4. Completar portal docente.
5. Añadir HTTPS, backups y CI.

**¿Está listo para producción?**
No. Es un MVP funcional. Falta endurecimiento, despliegue, monitoreo, backups y pruebas de carga.

---

## 8. Chuleta de URLs y comandos

```bash
# Backend
cd selerium-backend
npm run dev
curl http://localhost:3000/

# Tests
npm test

# Frontend
cd selerium-frontend
python3 -m http.server 5500

# FTPS (si aplica)
./ftp-server.sh status

# Login alumno
curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"alumno2@escuela.edu","password":"password123"}'

# Login profesor
curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"profesor@escuela.edu","password":"password123"}'

# Sin token
curl -i http://localhost:3000/api/cursos
```

---

## 9. Cierre sugerido

> “Selerium no es solo una maqueta: tiene autenticación real con JWT, separación de roles aplicada en el backend, reglas de propiedad e inscripción, almacenamiento de archivos con FTPS y URLs firmadas, y 49 pruebas automatizadas. Lo que falta es conectar más pantallas del frontend y completar el portal docente. Preferimos mostrar con claridad qué está listo y qué sigue, antes que prometer algo que todavía no funciona.”

---

## 10. Enlaces

- Anterior: [`07_Puesta_en_Marcha_y_Pruebas.md`](07_Puesta_en_Marcha_y_Pruebas.md)
- Siguiente: [`09_Contexto_de_Equipo_y_Chuleta.md`](09_Contexto_de_Equipo_y_Chuleta.md)
- Arquitectura: [`01_Vision_General_y_Arquitectura.md`](01_Vision_General_y_Arquitectura.md)
- Auth: [`05_Autenticacion_y_Roles.md`](05_Autenticacion_y_Roles.md)
