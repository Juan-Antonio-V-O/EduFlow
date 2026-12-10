# 07 · Puesta en marcha y pruebas

> **Idea central:** hay tres modos de demo. Elige uno **antes** de presentar, déjalo escrito y pruébalo en la misma máquina. Para la prueba de autenticación, el modo mock es el más resistente; para la demo completa, Firebase real.

---

## 1. Requisitos

| Herramienta | Versión / nota |
|---|---|
| Node.js | 20 o superior (probado con Node 22). |
| npm | Incluido con Node. |
| Python 3 | Solo para servir el frontend estático (`http.server`). |
| Firebase | Cuenta de servicio con Firestore y Auth (modo real). |
| vsftpd + OpenSSL | Solo para la demo FTPS local. |
| Permisos | `sudo` para configurar vsftpd y el certificado. |

No se necesita Docker, ni base SQL, ni bundler.

---

## 2. Elegir el modo de demo

| Modo | `.env` clave | Qué funciona | Qué no funciona | Cuándo usarlo |
|---|---|---|---|---|
| **A. Mock de auth** | `MOCK_MODE=true` + `STORAGE_DRIVER=local` | Login, activación, JWT, 401/403, redirección por rol, logout. | Cursos, tareas, biblioteca, `/me` y calificaciones → `503 FIRESTORE_UNAVAILABLE`. | Prueba de autenticación de mañana o si no hay Firebase. |
| **B. Firebase real** | `MOCK_MODE=false` + cuenta de servicio + `STORAGE_DRIVER=local` | Todo el flujo de datos; archivos en disco local. | Nada del flujo principal; FTPS no. | Demo completa recomendada. |
| **C. Firebase + FTPS** | Modo B + `STORAGE_DRIVER=ftp` + vsftpd | Todo + subida/descarga real por FTPS. | Requiere servidor, certificado y permisos. | Solo si ya lo probaste en la misma máquina. |

> **Regla:** no mezcles modos a mitad de la demo. Si empiezas en mock, no prometas tareas ni calificaciones.

---

## 3. Preparar el backend

```bash
cd selerium-backend
npm install
cp .env.example .env
```

Genera un secreto real:

```bash
openssl rand -hex 32
```

Edita `selerium-backend/.env`. El archivo de ejemplo trae `MOCK_MODE=false` y `STORAGE_DRIVER=ftp`; **cámbialos según el modo**.

> **No dejes el `JWT_SECRET` de ejemplo.** El valor `cambia_esto_por_una_cadena_larga_y_aleatoria` tiene 44 caracteres y pasa la validación de longitud, pero es público y conocido. Sustitúyelo siempre por el resultado de `openssl rand -hex 32`.

### 3.1 Modo A — Mock de autenticación

```env
PORT=3000
MOCK_MODE=true
STORAGE_DRIVER=local
JWT_SECRET=<pega aquí el resultado de openssl rand -hex 32>
LOG_LEVEL=info
LOG_FORMAT=text
```

No necesitas Firebase ni FTP. El servidor arranca sin cuenta de servicio.

### 3.2 Modo B — Firebase real

```env
PORT=3000
MOCK_MODE=false
FIREBASE_SERVICE_ACCOUNT_PATH=./src/config/serviceAccountKey.json
STORAGE_DRIVER=local
JWT_SECRET=<secreto real>
LOG_LEVEL=info
LOG_FORMAT=text
```

Verifica que la cuenta de servicio exista en la ruta indicada y que tenga permisos de Firestore y Firebase Auth.

### 3.3 Modo C — Firebase + FTPS

Parte del modo B y añade:

```env
STORAGE_DRIVER=ftp
FTP_HOST=127.0.0.1
FTP_PORT=21
FTP_USER=ftpselerium
FTP_PASSWORD=<clave real>
FTP_SECURE=true
FTP_TLS_STRICT=false
FTP_BASE_PATH=/
FTP_TIMEOUT_MS=10000
FTP_VERBOSE=false
FILES_STATIC_PATH=/srv/ftp/selerium
```

- `FTP_TLS_STRICT=false` solo para el certificado autofirmado local.
- `FILES_STATIC_PATH` es obligatorio para que `/files` se monte con driver FTP.
- Configura vsftpd antes: [`06_FTP_y_Almacenamiento.md`](06_FTP_y_Almacenamiento.md) o [`../../selerium-backend/docs/FTPS.md`](../../selerium-backend/docs/FTPS.md).
- `./ftp-server.sh start` ya arranca **vsftpd y el backend**. Si lo usas, no ejecutes `npm run dev` a la vez o tendrás dos procesos peleando por el puerto 3000.

### 3.4 Arrancar

```bash
npm run dev     # nodemon, reinicia al guardar
npm start       # proceso normal
```

Deberías ver algo como:

```text
Servidor de Selerium corriendo exitosamente en http://localhost:3000
Almacenamiento de archivos: local
```

En mock, además:

```text
⚠️  [MOCK MODE] Firebase desactivado. Usando datos simulados.
```

Comprueba salud:

```bash
curl http://localhost:3000/
```

Respuesta esperada:

```json
{ "message": "API de Selerium en línea y funcionando correctamente" }
```

### 3.5 Errores de arranque frecuentes

| Mensaje | Causa | Solución |
|---|---|---|
| `JWT_SECRET no está definido o es demasiado corto` | Falta el secreto o tiene < 32 caracteres. | Genera uno con `openssl rand -hex 32`. |
| `El driver FTP requiere FTP_USER y FTP_PASSWORD` | `STORAGE_DRIVER=ftp` sin credenciales. | Complétalas o usa `local`. |
| `Cannot find module ...serviceAccountKey.json` | Ruta incorrecta o archivo ausente. | Revisa `FIREBASE_SERVICE_ACCOUNT_PATH`. |
| `EADDRINUSE` | Puerto 3000 ocupado. | Cambia `PORT` o mata el proceso. |
| `STORAGE_DRIVER inválido` | Valor distinto de `local`, `ftp`, `s3`. | Corrige el `.env`. |

---

## 4. Preparar el frontend

```bash
cd selerium-frontend
python3 -m http.server 5500
```

Abre:

```text
http://localhost:5500
```

**No abras `index.html` con `file://`.** El navegador bloquea `fetch`/CORS y las rutas relativas cambian.

### Cómo encuentra la API

`src/services/api.js` usa por defecto:

```text
http://<host-actual>:3000
```

Si abres el frontend en `http://localhost:5500`, llama a `http://localhost:3000`. Si lo abres desde otra máquina o IP, llama a esa misma IP en el puerto 3000. Asegúrate de que el backend escuche en una interfaz accesible y de configurar CORS:

```env
CORS_ORIGINS=http://192.168.1.50:5500
```

También puedes sobrescribir la URL antes de cargar `api.js`:

```html
<script>
  window.SELERIUM_API_URL = 'http://localhost:3000';
</script>
```

---

## 5. Ejecutar los tests

```bash
cd selerium-backend
npm test
```

### Qué hace la suite

- Fuerza `MOCK_MODE=true` (aunque tu `.env` diga otra cosa).
- Usa `STORAGE_DRIVER=local` en una carpeta temporal.
- Usa secretos JWT/HMAC exclusivos de test.
- Sube el límite de rate limit para que no interfiera.
- No toca Firestore ni el FTPS real.
- Arranca servidores efímeros en `127.0.0.1:0`.

### Resultado esperado

```text
# tests 49
# pass 49
# fail 0
```

Si ves `49/49`, la base está sana. Si falla algo, **no presentes todavía**: primero resuelve el fallo.

### Qué cubre

| Área | Ejemplos |
|---|---|
| Auth | Registro, login, activación, token, 401/403, JSON inválido. |
| Archivos | Firma válida, alterada, expirada, archivo inexistente. |
| Validación | Zod de cursos, tareas, entregas, biblioteca, subidas. |
| Magic bytes | PDF, PNG, texto, contenido falso, extensión incorrecta. |
| Logger | Niveles y formato JSON. |
| URLs firmadas | HMAC, ruta, expiración, rutas peligrosas. |
| Modelo de usuario | Roles, normalización, longitudes, `passwordHash` oculto. |

---

## 6. Prueba de autenticación paso a paso

Esta es la prueba que mañana se hará antes de la presentación. Hazla en **modo A** salvo que ya tengas Firebase verificado.

### 6.1 Preparar un estado limpio

1. Cierra todas las pestañas del frontend.
2. Abre `http://localhost:5500`.
3. Si había una sesión, pulsa **Cerrar sesión**.
4. En DevTools → Application → Storage, borra `sessionStorage` y `localStorage` del origen `http://localhost:5500`.
5. Reinicia el backend para resetear usuarios mock y el rate limit.

### 6.2 Login de alumno activado

- Usuario: `alumno2@escuela.edu`
- Contraseña: `password123`

**Esperado:** entra a `Templates/Alumnos/inicio.html`, el sidebar muestra el nombre real y el rol “Estudiante”.

### 6.3 Login de profesor

- Usuario: `profesor@escuela.edu`
- Contraseña: `password123`

**Esperado:** entra a `Templates/Profesores/inicio.html`, ve “Módulo en construcción” y su nombre real.

### 6.4 Activación de una cuenta nueva

- Usuario: `alumno@escuela.edu`
- Contraseña: `comodin123`

**Esperado:** no entra al portal; va a `Templates/registro.html` con el correo precargado. Define una contraseña que cumpla las cinco reglas (8–16, mayúscula, minúscula, número y especial). Al terminar, vuelve al login.

Luego inicia sesión con la nueva contraseña. **Esperado:** entra como alumno.

> En mock, la activación modifica el usuario en memoria. Si reinicias el backend, vuelve a estar sin activar con `comodin123`.

### 6.5 401 sin token

```bash
curl -i http://localhost:3000/api/cursos
```

**Esperado:** `401 UNAUTHORIZED`.

### 6.6 401 con token inválido

```bash
curl -i http://localhost:3000/api/cursos \
  -H 'Authorization: Bearer token.falso.aqui'
```

**Esperado:** `401 UNAUTHORIZED`.

### 6.7 403 por rol incorrecto

Obtén el token de alumno:

```bash
TOKEN_ALUMNO=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"alumno2@escuela.edu","password":"password123"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
```

Intenta crear una tarea:

```bash
curl -i -X POST http://localhost:3000/api/tareas \
  -H "Authorization: Bearer $TOKEN_ALUMNO" \
  -H 'Content-Type: application/json' \
  -d '{}'
```

**Esperado:** `403 FORBIDDEN` (el rol se comprueba antes que el cuerpo).

Ahora el token de profesor contra una ruta de alumno:

```bash
TOKEN_PROFESOR=$(curl -s -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"identifier":"profesor@escuela.edu","password":"password123"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

curl -i http://localhost:3000/api/calificaciones \
  -H "Authorization: Bearer $TOKEN_PROFESOR"
```

**Esperado:** `403 FORBIDDEN`.

### 6.8 Perfil (`/me`)

```bash
curl -s http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer $TOKEN_ALUMNO"
```

- **Modo real:** `200` con `uid`, `name`, `email`, `matricula`, `role`.
- **Modo mock:** `503 FIRESTORE_UNAVAILABLE`. **No es un fallo del login**; el guard del frontend lo tolera.

### 6.9 Logout y botón Atrás

1. Inicia sesión y entra a una vista privada.
2. Pulsa **Cerrar sesión**.
3. Pulsa **Atrás** en el navegador.

**Esperado:** vuelve al login, no a la vista privada. Esto valida el fix de bfcache (`logoutMark` + `pageshow`).

### 6.10 Decodificar el JWT sin verificarlo

```bash
node -e '
const t = process.argv[1];
const p = JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString());
console.log({ uid: p.uid, role: p.role, iss: p.iss, exp: new Date(p.exp*1000).toISOString() });
' "$TOKEN_ALUMNO"
```

**Qué mostrar:** `uid`, `role`, `iss`, `exp`. **No mostrar** el token completo ni el secreto.

---

## 7. Reset antes de la demo

### Modo mock

- Reinicia el backend: los usuarios mock vuelven a su estado inicial y el rate limit se limpia.
- Cierra pestañas o borra `sessionStorage`.
- Si activaste `alumno@escuela.edu`, después del reinicio vuelve a pedir activación.

### Modo real

- No hay un `seed` único fiable. Varios scripts de `selerium-backend/scripts/` son históricos y algunos importan `./firebase`, un archivo que ya no existe en esa carpeta. **No los uses como plan de siembra sin revisarlos.**
- Para la demo, usa datos ya cargados o crea los necesarios por API con un profesor:
  1. Login del profesor.
  2. Crear curso.
  3. Inscribir al alumno.
  4. Crear tarea.
- Verifica que el alumno de demo esté inscrito en un curso con al menos una tarea.

### Rate limit

- Es en memoria: **reiniciar el backend lo resetea**.
- No hagas 20 intentos fallidos seguidos antes de presentar.
- Si recibes `429`, espera 15 minutos o reinicia el backend.

---

## 8. Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| `EADDRINUSE: address already in use :::3000` | Otro proceso usa el puerto. | `PORT=3001 npm run dev` y ajusta el frontend, o mata el proceso. |
| El frontend carga pero todo da error de red | Backend caído o URL incorrecta. | Comprueba `http://localhost:3000/` y la consola del navegador. |
| Error CORS | Origen no permitido. | Abre el frontend en `localhost`/`127.0.0.1` o añade el origen a `CORS_ORIGINS`. |
| `503 FIRESTORE_UNAVAILABLE` | Estás en `MOCK_MODE=true`. | Es esperado en mock; usa modo real para datos. |
| Login correcto pero sin token | Cuenta sin activar. | Completa la activación. |
| `401` al poco tiempo | Token expirado (8 h) o `JWT_SECRET` cambió. | Vuelve a iniciar sesión. |
| `429 Too Many Requests` | Rate limit de login. | Espera 15 min o reinicia el backend. |
| `403 FILE_URL_INVALID` | URL firmada vencida o alterada. | Vuelve a abrir el recurso desde la app para obtener una nueva. |
| `404` en `/files` con firma válida | El archivo no existe en `FILES_STATIC_PATH`. | Revisa la ruta y los permisos. |
| FTPS `FTP_CONNECT` | vsftpd detenido, certificado o permisos. | `./ftp-server.sh status` y `journalctl -u vsftpd -n 50`. |
| FTPS `self-signed certificate` | `FTP_TLS_STRICT=true` con certificado local. | En local usa `false`; en producción instala un certificado válido. |
| La subida FTP se queda colgada | Rango pasivo bloqueado. | Abre `30000-30100/tcp` o ajusta vsftpd. |
| `/files` no existe con driver FTP | Falta `FILES_STATIC_PATH`. | Defínelo y reinicia. |
| Página en blanco | Abriste con `file://` o falta un script. | Sirve por HTTP y revisa la consola. |
| Atrás muestra una página privada | Caché del navegador. | Verifica el fix de bfcache; recarga forzada y prueba de nuevo. |

---

## 9. Checklist de la prueba de autenticación

- [ ] Backend arrancado y salud OK.
- [ ] Frontend en `http://localhost:5500`.
- [ ] Modo de demo decidido y escrito.
- [ ] `JWT_SECRET` de 32+ caracteres.
- [ ] Credenciales de alumno, profesor y cuenta sin activar a mano.
- [ ] `curl` o Postman listos.
- [ ] Rate limit limpio (backend reiniciado).
- [ ] Pestañas y `sessionStorage` limpios.
- [ ] 401, 403, activación y logout/Atrás probados.
- [ ] Capturas de respaldo por si falla la red.

---

## 10. Cómo explicarlo en 30 segundos

> \"El proyecto se levanta con Node 20 o superior: `npm install`, un `.env` con `JWT_SECRET` y el modo elegido, y `npm run dev`. El frontend es estático y se sirve con `python3 -m http.server 5500`. Hay tres modos: mock solo para autenticación, Firebase real para la demo completa, y Firebase + FTPS para archivos. La suite tiene 49 pruebas y no toca Firestore ni el FTP real: fuerza mock, almacenamiento temporal y secretos de test. Para mañana, la prueba de autenticación se hace en mock y cubre login de alumno, login de profesor, activación, 401, 403 y logout con Atrás.\"

## 11. Enlaces

- Anterior: [`06_FTP_y_Almacenamiento.md`](06_FTP_y_Almacenamiento.md)
- Siguiente: [`08_Guion_de_Demo_y_Preguntas.md`](08_Guion_de_Demo_y_Preguntas.md)
- Auth en detalle: [`05_Autenticacion_y_Roles.md`](05_Autenticacion_y_Roles.md)
- FTPS: [`06_FTP_y_Almacenamiento.md`](06_FTP_y_Almacenamiento.md)
- README oficial: [`../../README.md`](../../README.md)
