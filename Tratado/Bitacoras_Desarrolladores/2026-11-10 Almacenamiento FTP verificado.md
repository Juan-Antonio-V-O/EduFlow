Relaciones: [[@BK2_Antonio]], [[00_Índice_Bitácoras]], [[2026-11-09 Integración del frontend de alumno]], [[2026-11-05 APIs P1 del backend]].

# 🗄️ Almacenamiento FTP verificado — 10 de noviembre de 2026

**Área:** Backend / Infraestructura  
**Estado:** ✅ Verificado de extremo a extremo  
**Alcance:** driver FTP, servidor vsftpd local, migración de una entrega real y cierre del entorno  
**Cierre de:** [[2026-11-09 Integración del frontend de alumno]]

## 🎯 Objetivo

La integración del frontend del alumno quedó cerrada el 9 de noviembre con **18/18 pruebas**. Faltaba dejar constancia detallada de la capa que recibe los archivos: confirmar que el backend escribe por FTP, que el navegador descarga por HTTP y que una entrega real puede migrarse sin pérdida.

Esta nota documenta ese cierre. El trabajo terminó después de medianoche, por eso se registra con fecha **10 de noviembre**.

## 🧭 Resumen de la jornada

| Frente | Resultado |
|---|---|
| Auth, clases y tareas del alumno | ✅ 18/18 pruebas de extremo a extremo |
| Adaptador FTP | ✅ `save` → `GET /files` 200 → `remove` → 404 |
| Entrega real migrada | ✅ 69,170 bytes, descarga HTTP 200 |
| Copia local | ✅ Eliminada tras verificar checksum |
| Entorno | ✅ Backend y vsftpd detenidos; puertos libres |

## 🏗️ Cómo viaja un archivo

```text
Alumno ──multipart──▶ Express ──FTP──▶ vsftpd ──▶ /srv/ftp/selerium/tareas/...
Alumno ◀──HTTP /files── Express ◀──lectura── /srv/ftp/selerium
```

- El navegador **nunca** habla FTP: solo sube por `POST /api/tareas/entregar` y descarga por `GET /files/...`.
- El backend usa **`basic-ftp`** y sube el buffer en memoria con `uploadFrom(Readable.from(buffer))`; no escribe archivos temporales.
- Antes de guardar, `fileContent.middleware.js` comprueba que el MIME declarado, la extensión y la firma real del archivo coincidan (15-nov). Si no, responde `400 INVALID_FILE_CONTENT`.
- `storage.utils.js` sanea los nombres (tildes, espacios, `../`) y antepone un timestamp para evitar colisiones.
- Express publica la carpeta física en `/files` con `express.static`, sin listados de directorios (`index: false`) y sin archivos ocultos (`dotfiles: deny`).
- **Actualización 14-nov:** `/files` ya no es público. Express exige una URL firmada (`?exp=...&sig=...`) antes de servir el archivo. Ver `selerium-backend/docs/ARCHIVOS.md`.

## ⚙️ Servidor FTP local

- Servicio **vsftpd** con el usuario **`ftpselerium`**, enjaulado en `/srv/ftp/selerium`.
- Se habilitan escritura y rango pasivo **30000–30100**; el firewall abre el servicio FTP y ese rango.
- Mientras el servicio está activo se activa el booleano de SELinux **`ftpd_full_access`**; al detenerlo se revierte.
- `ftp-server.sh` automatiza el encendido y apagado de todo el entorno (FTP y backend):

| Comando | Efecto |
|---|---|
| `./ftp-server.sh start` | Inicia vsftpd, abre firewall, activa SELinux y levanta el backend en el puerto 3000. Pide sudo. |
| `./ftp-server.sh stop` | Apaga el backend (incluido nodemon si lo supervisa), detiene vsftpd, cierra firewall y revierte SELinux. Pide sudo. |
| `./ftp-server.sh restart` | Ejecuta `stop` y luego `start`. |
| `./ftp-server.sh status` | Muestra servicio, puerto 21, firewall, SELinux, backend, supervisor y driver. No pide sudo. |

- El backend se lanza en segundo plano con `node index.js`; su salida queda en `/tmp/selerium-backend-<uid>.log`.

- El FTP local se configuró inicialmente en plano. Desde el **15-nov** vsftpd exige **FTPS explícito** (`AUTH TLS`) y el backend usa `FTP_SECURE=true`; ver la actualización al final de esta nota y `selerium-backend/docs/FTPS.md`.

## 🔧 Configuración del backend

| Variable | Valor local | Nota |
|---|---|---|
| `STORAGE_DRIVER` | `ftp` | Driver activo. |
| `FILES_BASE_URL` | `http://localhost:3000/files` | Base de las URLs firmadas que recibe el navegador. |
| `FILES_SIGNING_SECRET` | `openssl rand -hex 32` | Secreto HMAC de las URLs de descarga. |
| `FILES_URL_TTL_SECONDS` | `3600` | Vigencia de cada URL firmada. |
| `FILES_STATIC_PATH` | `/srv/ftp/selerium` | Carpeta que Express publica en `/files` (con firma). |
| `FTP_HOST` / `FTP_PORT` | `127.0.0.1` / `21` | Servidor local. |
| `FTP_USER` | `ftpselerium` | Usuario del FTP. |
| `FTP_BASE_PATH` | `/` | Raíz del usuario (chroot). |
| `MAX_FILE_SIZE_MB` | `10` | Mismo límite que valida el frontend. |

> La contraseña FTP vive solo en `selerium-backend/.env`, que está fuera de Git. No se documenta aquí.

## 🧪 Verificación 1 — adaptador real

Se ejecutó el adaptador contra el vsftpd local, sin pasar por la interfaz:

1. `save()` con un buffer temporal.
2. La URL devuelta se pidió por HTTP y respondió **200**.
3. `remove()` eliminó el archivo.
4. La misma URL respondió **404** después del borrado.

Esto valida conexión, autenticación, `ensureDir`, `uploadFrom`, `remove` y construcción de URL. No quedaron archivos de prueba.

## 📄 Verificación 2 — entrega real migrada

Se tomó una entrega real que estaba en el almacenamiento local, se subió al FTP y se actualizó Firestore. Después se comprobó la descarga por HTTP.

| Dato | Valor |
|---|---|
| Documento | `submissions/5GrtsEGOOnTKsIMCglYh` |
| Tarea | `pS8LXIoUYU4gyLyTFKxA` |
| Alumno | `Tpvrszn2gXb9qmKrZgWMr1OFI2R2` |
| Nombre original | `Act_3_ ¿Qué harías si fueras el líder_Vargas Olvera Juan Antonio.pdf` |
| Ruta FTP | `tareas/pS8LXIoUYU4gyLyTFKxA/Tpvrszn2gXb9qmKrZgWMr1OFI2R2/1794289972196_Act_3_Que_harias_si_fueras_el_lider_Vargas_Olvera_Juan_Antonio.pdf` |
| Tamaño | `69,170` bytes |
| MIME | `application/pdf` |
| URL | `http://localhost:3000/files/tareas/pS8LXIoUYU4gyLyTFKxA/Tpvrszn2gXb9qmKrZgWMr1OFI2R2/1794289972196_Act_3_Que_harias_si_fueras_el_lider_Vargas_Olvera_Juan_Antonio.pdf` + `?exp=...&sig=...` (desde el 14-nov la URL es firmada) |
| SHA-256 | `3f8972e6a93ca6e0d4437577920522c433cce5d08ec7101358ddb48afe67dc11` |

- Firestore conserva `storagePath`, `fileUrl`, `size` y `mimeType`.
- La descarga por `/files` respondió **200** con `application/pdf` en la prueba del 10-nov; hoy requiere una URL firmada vigente.
- Se comparó el checksum antes de borrar la copia local; `selerium-backend/storage/` quedó vacío.
- **No borrar este archivo ni el documento:** es una entrega real del usuario y sirve como evidencia de la migración.

## 🔐 Actualización 15-nov — FTPS activo y probado

El tramo backend ↔ vsftpd dejó de usar FTP plano:

- `configurar-ftps.sh` generó el certificado autofirmado con SAN `DNS:localhost,IP:127.0.0.1`, configuró vsftpd con TLS 1.2/1.3 y guardó copia de la configuración anterior.
- El handshake con `openssl s_client -starttls ftp` devolvió **TLSv1.3** y `Verify return code: 0 (ok)`.
- El adaptador sube y elimina archivos por FTPS; el archivo es visible por un cliente con validación estricta de la CA local.
- Un cliente FTP plano recibe `530 Non-anonymous sessions must use encryption`.
- Prueba de extremo a extremo por la API con `MOCK_MODE=false` y un backend temporal en `:3999`: **32/32** comprobaciones.
  - `POST /api/tareas/entregar` → `201`; archivo en FTPS y entrega en Firestore.
  - URL firmada → `200`, `application/pdf` y bytes idénticos al PDF.
  - Sin firma o con la firma alterada → `403 FILE_URL_INVALID`.
  - Firestore guardó la URL canónica sin firma, el MIME y el tamaño.
  - Limpieza completa: entrega y archivo eliminados; Firestore volvió a 2 entregas y no quedaron restos remotos.

El procedimiento, la configuración y el diagnóstico están en `selerium-backend/docs/FTPS.md`.

## 🧹 Cierre del entorno

Al terminar las pruebas se apagó todo de forma ordenada:

| Recurso | Estado final |
|---|---|
| Backend (`:3000`) | Detenido; no queda `node index.js`. |
| vsftpd (`:21`) | Detenido y deshabilitado al arranque. |
| SELinux `ftpd_full_access` | `off`. |
| Firewall (FTP y 30000–30100) | Cerrado. |
| `STORAGE_DRIVER` | `ftp` (se conserva la configuración). |
| `ALLOW_LEGACY_UPLOAD` | Retirado el 14-nov; ya no existe en el código ni en `.env`. |

El archivo migrado sigue en `/srv/ftp/selerium/...` aunque el servicio esté apagado.

## ▶️ Para reanudar

```bash
# Levanta FTP y backend juntos (pide sudo)
./ftp-server.sh start

# Estado de ambos sin cambiar nada
./ftp-server.sh status

# Apaga backend y FTP
./ftp-server.sh stop
```

El frontend se sirve como en las pruebas, por ejemplo:

```bash
cd selerium-frontend
python3 -m http.server 8080
```

> Si el FTP está apagado y `STORAGE_DRIVER=ftp`, cualquier entrega falla con `FTP_CONNECT`. Para trabajar sin FTP, cambia a `STORAGE_DRIVER=local` **y comenta también `FILES_STATIC_PATH`**; de lo contrario los archivos se guardarían en `storage/` pero `/files` seguiría sirviendo `/srv/ftp/selerium`.

## 🚧 Pendientes

> **Actualización 14-nov:** `ALLOW_LEGACY_UPLOAD` ya fue retirado, `POST /api/tareas/entregar` exige JWT y `/files` exige URLs firmadas.
>
> **Actualización 15-nov:** el contrato está documentado en `selerium-backend/docs/ARCHIVOS.md` y las subidas validan el contenido real (magic bytes, extensión y estructura OOXML) antes de guardar. Un archivo que no coincide se rechaza con `400 INVALID_FILE_CONTENT`.

- Conectar `inicio`, `calificaciones` y `biblioteca` del alumno.
- Implementar el módulo de profesor.
- FTPS local ya activo y verificado: vsftpd exige TLS y el backend usa `FTP_SECURE=true`. En producción falta un certificado real o de CA corporativa y `FTP_TLS_STRICT=true`.
- Para producción: FTPS o S3, proxy de `/files` al backend (o validación `secure_link` en nginx) y respaldo de `/srv/ftp/selerium`.
- `horario`, `calendario` y `comunicación` siguen siendo vistas estáticas.

## 📁 Archivos clave

| Archivo | Función |
|---|---|
| `ftp-server.sh` | Inicio, parada y estado del entorno local (FTP + backend); valida el certificado FTPS. |
| `configurar-ftps.sh` | Genera el certificado autofirmado y configura TLS en vsftpd. |
| `selerium-backend/src/config/storage.config.js` | Configuración única de almacenamiento y límites. |
| `selerium-backend/src/services/storage/ftp.storage.js` | Driver FTP/FTPS (`save`, `remove`, `getUrl`). |
| `selerium-backend/src/services/storage/storage.utils.js` | Saneamiento de nombres y construcción de rutas/URL. |
| `selerium-backend/src/services/storage/url-firmada.js` | Firma y validación HMAC de URLs de descarga. |
| `selerium-backend/src/middlewares/files.middlewares.js` | Middleware que protege `/files`. |
| `selerium-backend/src/utils/file-signature.js` | Detector de firmas (magic bytes) y reglas MIME/extensión. |
| `selerium-backend/src/middlewares/fileContent.middleware.js` | Valida el contenido real antes de guardar el archivo. |
| `selerium-backend/docs/ARCHIVOS.md` | Contrato de descargas firmadas y validación de subidas. |
| `selerium-backend/docs/FTPS.md` | Certificado, configuración TLS de vsftpd y diagnóstico de FTPS. |
| `selerium-backend/index.js` | Montaje de `/files` con firma + `express.static`. |
| `selerium-backend/.env` | Configuración FTP activa (fuera de Git). |
| `Tratado/Bitacoras_Desarrolladores/2026-11-09 Integración del frontend de alumno.md` | Pruebas 18/18 del flujo de alumno. |

## ✅ Conclusión

El circuito **FTP → Firestore → HTTP** quedó probado con una entrega real: el backend guarda el archivo fuera del repositorio, Firestore conserva la referencia y el navegador lo descarga por `/files`. El entorno queda apagado y puede reproducirse con un solo `./ftp-server.sh start`.
