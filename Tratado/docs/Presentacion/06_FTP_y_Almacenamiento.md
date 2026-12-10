# 06 · FTP y almacenamiento de archivos

> **Idea central:** los archivos **no** se guardan en Firestore. El backend usa un *driver* intercambiable (disco local o FTPS), y el navegador **nunca** habla FTP: descarga por HTTP desde `/files` con una URL firmada y temporal. FTPS protege solo el tramo backend ↔ servidor de archivos.

---

## 1. Por qué los archivos no van en Firestore

Firestore es una base de documentos, no un sistema de archivos:

- El límite por documento es **1 MB**; una entrega o un PDF de biblioteca lo supera con facilidad.
- Guardar binarios en la base encarece lecturas, copias de seguridad y consultas.
- Mezclar datos y archivos complica la limpieza y la migración.

**Decisión:** Firestore guarda **metadatos** (`storagePath`, `fileName`, `mimeType`, `size`, URL canónica) y el binario vive en disco o en el servidor FTPS.

---

## 2. La interfaz del driver

Todos los drivers cumplen el mismo contrato (`src/services/storage/storage.contract.js`):

| Método | Entrada | Salida / efecto |
|---|---|---|
| `save(buffer, { fileName, mimeType, folder })` | Buffer en memoria + metadatos | `{ storagePath, url, fileName, size, mimeType }` |
| `remove(storagePath)` | Ruta relativa | Borra el archivo; si no existe, no falla. |
| `getUrl(storagePath)` | Ruta relativa | URL HTTP canónica **sin firma**. |

La fábrica (`src/services/storage/index.js`) elige el driver según `STORAGE_DRIVER`:

```js
const { storage } = require('../services/storage');
await storage.save(buffer, { fileName, mimeType, folder });
```

| Driver | Estado | Uso |
|---|---|---|
| `local` | **Implementado** | Desarrollo; escribe bajo `LOCAL_STORAGE_PATH`. |
| `ftp` | **Implementado** | Maqueta institucional; FTP plano o FTPS explícito. |
| `s3` | **Reservado** | Lanza `DRIVER_NOT_IMPLEMENTED`; previsto para despliegue. |

**Ventaja del contrato:** el controlador de tareas y el de biblioteca no saben si el archivo terminó en disco o en FTPS. Cambiar de destino es cambiar el `.env`, no el código.

---

## 3. Flujo completo de una subida

```mermaid
flowchart TD
    A[Formulario multipart/form-data] --> B[Multer memoryStorage]
    B --> C{fileFilter: MIME permitido}
    C -- No --> E1[400 INVALID_FILE_TYPE]
    C -- Sí --> D{fileContent: magic bytes + extensión}
    D -- No --> E2[400 INVALID_FILE_CONTENT]
    D -- Sí --> F[storage.save buffer]
    F --> G{Driver}
    G -- local --> H[Disco local]
    G -- ftp --> I[FTPS: ensureDir + uploadFrom]
    H --> J[Firestore: metadatos + storagePath]
    I --> J
    J -- Falla --> K[storage.remove: compensación]
    J -- OK --> L[Serializar con URL firmada]
    L --> M[Respuesta 201 al navegador]
```

### Paso a paso

1. El navegador envía `multipart/form-data` con el archivo en el campo `archivo`.
2. **Multer** lo recibe en memoria (`memoryStorage`), no escribe un temporal.
3. **`fileFilter.middleware.js`** comprueba el MIME declarado contra una lista blanca.
4. **`fileContent.middleware.js`** comprueba que la **firma real** (magic bytes) y la extensión correspondan al MIME.
5. **`storage.save()`** sanea el nombre, construye la ruta y guarda el buffer.
6. **Firestore** registra la entrega o el recurso con `storagePath`, MIME, tamaño y URL canónica sin firma.
7. Si Firestore falla después de guardar el archivo, el controlador llama a `storage.remove()` para no dejar huérfanos.
8. Al serializar la respuesta, el backend genera una **URL firmada** nueva.

### Reentrega de una tarea

- Se actualiza **el mismo documento** de `submissions`.
- Se reinicia la calificación anterior.
- Cuando la nueva entrega ya quedó registrada, se borra el archivo anterior.
- Si el borrado del anterior falla, se registra el error pero la reentrega no se pierde.

### Borrado de un recurso de biblioteca

- Firestore marca `isDeleted: true` (borrado lógico).
- El controlador borra el binario solo si `storagePath` empieza por `biblioteca/`.
- Si el borrado físico falla, se registra el error; el recurso ya no se lista.

---

## 4. Rutas y nombres de archivo

Las carpetas las decide el controlador:

| Módulo | Carpeta | Ejemplo |
|---|---|---|
| Entregas | `tareas/<tareaId>/<alumnoId>` | `tareas/abc123/uid_alumno/` |
| Biblioteca | `biblioteca/<courseId>` | `biblioteca/curso_matematicas_101/` |

`construirRutaRelativa()` aplica estas protecciones:

- Elimina acentos y diacríticos.
- Sustituye caracteres no permitidos por `_`.
- Quita puntos y guiones al inicio/final.
- Recorta el nombre a 80 caracteres y la extensión a 15.
- Añade un **timestamp** al nombre para evitar colisiones: `1730000000000_ensayo.pdf`.
- Rechaza segmentos vacíos, `.` y `..` (path traversal).

El driver local vuelve a comprobar que la ruta absoluta siga dentro de `LOCAL_STORAGE_PATH`. El driver FTP usa `path.posix` y `ensureDir`, que crea las carpetas intermedias.

---

## 5. Driver local

- Archivo: `src/services/storage/local.storage.js`.
- Escribe en `LOCAL_STORAGE_PATH` (por defecto `selerium-backend/storage`).
- Crea carpetas con `fs.mkdir(..., { recursive: true })`.
- Escribe el buffer completo con `fs.writeFile`.
- `remove()` ignora `ENOENT` (el archivo ya no está).
- Express sirve esa carpeta en `/files` cuando el driver es `local`.

**Uso:** desarrollo y demo sin vsftpd. Es el modo más resistente para la presentación si no quieres depender del FTP.

---

## 6. Driver FTP / FTPS

Archivo: `src/services/storage/ftp.storage.js`. Usa **`basic-ftp`**.

### Cómo se conecta

```js
const client = new Client(config.ftp.timeoutMs);
await client.access({
  host, port, user, password,
  secure: config.ftp.secure,                          // true = AUTH TLS
  secureOptions: {
    rejectUnauthorized: config.ftp.tlsStrict,         // true = valida certificado
  },
});
```

- **Una conexión por operación**: simple y suficiente para el volumen del proyecto. No hay pool.
- La conexión se cierra siempre en `finally`, haya éxito o error.
- `FTP_VERBOSE=true` activa el log del protocolo (útil para depurar; ruidoso).

### Cómo sube

1. `construirRutaRelativa(folder, fileName)` calcula una ruta segura.
2. `ensureDir(FTP_BASE_PATH)` entra en la raíz del usuario FTP (chroot).
3. `ensureDir(carpetaRemota)` crea los niveles que falten.
4. `uploadFrom(Readable.from(buffer), nombreRemoto)` envía el buffer como stream, sin archivo temporal.
5. Devuelve `storagePath`, URL canónica, nombre, tamaño y MIME.

### Cómo borra

1. Entra en `FTP_BASE_PATH`.
2. `client.remove(storagePath)`.
3. Si el servidor responde `550` (no existe), se considera éxito.
4. Cualquier otro error se envuelve en `StorageError('FTP_DELETE', ...)`.

### Errores

| Código | Cuándo |
|---|---|
| `FTP_CONNECT` | No se pudo conectar/autenticar. |
| `FTP_UPLOAD` | Falló la creación de carpetas o la subida. |
| `FTP_DELETE` | Falló el borrado por una causa distinta a “no existe”. |

El manejador global los convierte en `502` con mensaje uniforme, sin exponer credenciales.

---

## 7. Configuración FTPS

### Variables

| Variable | Por defecto | Efecto |
|---|---|---|
| `STORAGE_DRIVER` | `local` en código; `ftp` en `.env.example` | Driver activo. |
| `FTP_HOST` | `127.0.0.1` | Host del servidor. |
| `FTP_PORT` | `21` | Puerto de control. |
| `FTP_USER` | — | Obligatorio si el driver es `ftp`. |
| `FTP_PASSWORD` | — | Obligatorio si el driver es `ftp`. |
| `FTP_SECURE` | `false` | `true` activa **FTPS explícito** (AUTH TLS). |
| `FTP_TLS_STRICT` | `false` | `true` valida el certificado del servidor. |
| `FTP_BASE_PATH` | `/` | Raíz dentro del FTP (chroot del usuario). |
| `FTP_TIMEOUT_MS` | `10000` | Timeout de conexión/operación. |
| `FTP_VERBOSE` | `false` | Log detallado del protocolo. |
| `MAX_FILE_SIZE_MB` | `10` | Límite por archivo (Multer). |

**Fallo rápido:** si `STORAGE_DRIVER=ftp` y faltan usuario o contraseña, el servidor **no arranca**. Es intencional.

### Montaje local (vsftpd)

```bash
# 1. Certificado autofirmado + configuración de vsftpd
sudo ./configurar-ftps.sh

# 2. Arrancar el entorno
./ftp-server.sh start

# 3. Estado
./ftp-server.sh status
```

El script de configuración:

1. Genera `/etc/pki/tls/certs/selerium-ftp.crt` y `/etc/pki/tls/private/selerium-ftp.key` si no existen.
2. Hace copia de `/etc/vsftpd/vsftpd.conf`.
3. Añade un bloque idempotente con TLS 1.2/1.3, `AUTH TLS`, `force_local_logins_ssl=YES` y `force_local_data_ssl=YES`.
4. Reinicia vsftpd si estaba activo.

El certificado local incluye `Subject Alternative Name: DNS:localhost, IP:127.0.0.1`.

### Qué bloque añade a vsftpd

```ini
ssl_enable=YES
allow_anon_ssl=NO
force_local_logins_ssl=YES
force_local_data_ssl=YES
ssl_tlsv1=NO
ssl_tlsv1_1=NO
ssl_tlsv1_2=YES
ssl_tlsv1_3=YES
require_ssl_reuse=NO
rsa_cert_file=/etc/pki/tls/certs/selerium-ftp.crt
rsa_private_key_file=/etc/pki/tls/private/selerium-ftp.key
```

- `force_local_logins_ssl` y `force_local_data_ssl` impiden usar FTP plano.
- `ssl_tlsv1` y `ssl_tlsv1_1` se desactivan; solo TLS 1.2/1.3.
- `require_ssl_reuse=NO` evita problemas con clientes que no reutilizan la sesión TLS en el canal de datos.
- El script elimina su bloque anterior antes de escribirlo, así que se puede ejecutar varias veces sin duplicar directivas.

### Qué hace `ftp-server.sh`

| Comando | Efecto |
|---|---|
| `./ftp-server.sh start` | Habilita/inicia vsftpd **y** arranca el backend en `:3000`. |
| `./ftp-server.sh stop` | Detiene backend y vsftpd. |
| `./ftp-server.sh restart` | Reinicia ambos. |
| `./ftp-server.sh status` | Muestra el estado sin cambiar nada. |

Antes de arrancar valida que existan el usuario `ftpselerium`, la carpeta `/srv/ftp/selerium`, vsftpd y el certificado cuando `FTP_SECURE=true`. Si falta algo, falla con un mensaje claro.

### `.env` local típico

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

- `FTP_TLS_STRICT=false` solo porque el certificado local es autofirmado.
- `FILES_STATIC_PATH` es la carpeta física que Express publica en `/files`. El proceso de Node necesita permiso de lectura. Sin ella, con driver FTP no se monta `/files` y las descargas no funcionan.

### Verificación

**Handshake TLS:**

```bash
openssl s_client -starttls ftp -connect 127.0.0.1:21 \
  -CAfile /etc/pki/tls/certs/selerium-ftp.crt
```

Debe mostrar `Verify return code: 0 (ok)` y el SAN esperado.

**Validación estricta con Node** (sin `FTP_TLS_STRICT=false`):

```bash
cd selerium-backend
node - <<'NODE'
require('dotenv').config();
const fs = require('fs');
const { Client } = require('basic-ftp');
(async () => {
  const client = new Client(10000);
  await client.access({
    host: '127.0.0.1',
    port: 21,
    user: process.env.FTP_USER,
    password: process.env.FTP_PASSWORD,
    secure: true,
    secureOptions: {
      rejectUnauthorized: true,
      ca: fs.readFileSync('/etc/pki/tls/certs/selerium-ftp.crt'),
    },
  });
  console.log('FTPS estricto OK:', await client.pwd());
  client.close();
})().catch((e) => { console.error(e); process.exit(1); });
NODE
```

**Subida y borrado directos:**

```bash
cd selerium-backend
node - <<'NODE'
const { storage } = require('./src/services/storage');
(async () => {
  const guardado = await storage.save(Buffer.from('prueba FTPS'), {
    fileName: 'prueba-ftps.txt',
    mimeType: 'text/plain',
    folder: 'pruebas',
  });
  console.log('Guardado:', guardado.storagePath);
  await storage.remove(guardado.storagePath);
  console.log('Eliminado correctamente');
})().catch((e) => { console.error(e); process.exit(1); });
NODE
```

**FTP plano rechazado:** con `force_local_logins_ssl=YES`, un cliente sin TLS recibe `530 Non-anonymous sessions must use encryption`. Eso confirma que no se puede degradar a FTP plano.

### Prueba de extremo a extremo ya realizada

El **15-nov-2026** se ejecutó una prueba completa con un backend temporal en `:3999`, `MOCK_MODE=false`:

1. Arranque con `PORT=3999 MOCK_MODE=false FILES_BASE_URL=http://localhost:3999/files`.
2. `POST /api/tareas/entregar` con JWT de alumno inscrito y un PDF válido.
3. Respuesta `201` con `storagePath` y `fileUrl` firmada.
4. Archivo visible por FTPS estricto (CA local) y en `/srv/ftp/selerium/...`.
5. `GET` de la URL firmada: `200`, `application/pdf`, bytes idénticos.
6. Sin firma o con firma alterada: `403 FILE_URL_INVALID`.
7. Firestore guardó la URL canónica sin firma, el MIME y el tamaño.
8. Limpieza: se borraron entrega y archivo; no quedaron restos.

**Resultado: 32/32 comprobaciones correctas.**

---

## 8. Descargas: URLs firmadas

### El problema

Un `<a href>`, `<img>` o `<video>` no puede enviar `Authorization: Bearer ...`. Si `/files` fuera público, cualquiera con la ruta podría descargar entregas ajenas.

### La solución

La API devuelve una URL con dos parámetros:

```text
http://localhost:3000/files/tareas/abc123/uid_alumno/ensayo.pdf?exp=1794747027&sig=5Kq...
```

- `exp`: expiración en segundos epoch.
- `sig`: HMAC-SHA256 en base64url de `"<ruta>\n<exp>"`.
- Secreto: `FILES_SIGNING_SECRET`; si no existe, `JWT_SECRET` (mínimo 32 caracteres).
- Vigencia: `FILES_URL_TTL_SECONDS` (3600 s = 1 h por defecto).

### La validación

`verificarFirmaArchivo` (middleware de `/files`):

1. Normaliza la ruta y rechaza `..`, segmentos vacíos y NUL.
2. Comprueba formato de `exp` y `sig`, y que `exp` no haya pasado.
3. Recalcula el HMAC y compara con `crypto.timingSafeEqual`.
4. Si algo falla: `403 FILE_URL_INVALID`, **sin revelar si el archivo existe**.
5. Si todo pasa: `express.static` sirve el archivo.

### Detalles de implementación

- La URL **canónica** guardada en Firestore no lleva firma. La firmada se genera al serializar cada respuesta.
- Si la URL caduca, el frontend vuelve a consultar el endpoint y recibe una nueva.
- Rotar `FILES_SIGNING_SECRET` invalida todas las URLs emitidas.
- El JWT **nunca** viaja en la URL (no queda en historial, logs ni `Referer`).

### Montaje de `/files` en Express

`src/app.js`:

```js
if (storageConfig.driver === 'local' || process.env.FILES_STATIC_PATH) {
  app.use('/files', verificarFirmaArchivo, express.static(storageConfig.filesStaticPath, {
    index: false,      // sin listados de directorio
    dotfiles: 'deny',  // sin archivos ocultos
    fallthrough: true,
    setHeaders(res) {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  }));
}
```

- Con driver local, `FILES_STATIC_PATH` cae por defecto en `LOCAL_STORAGE_PATH`.
- Con driver FTP, **debes** definir `FILES_STATIC_PATH`; si no, `/files` no se monta.

### Producción con nginx

Si nginx sirve `/files` directamente, debe validar la misma firma:

- **Opción simple:** hacer proxy de `/files` al backend (mantiene una sola implementación).
- **Opción nginx:** usar `secure_link` con el mismo algoritmo HMAC.
- **Nunca:** `location /files/ { root ...; }` sin validación; anularía toda la protección.

---

## 9. Validación de contenido en subidas

Antes de guardar se comprueban **tres cosas**:

1. **MIME declarado** en la lista blanca (`fileFilter.middleware.js`).
2. **Extensión** del nombre original coherente con ese MIME.
3. **Firma real** del contenido (magic bytes) coherente con el MIME (`file-signature.js`).

Si algo no coincide:

```json
{
  "success": false,
  "message": "El contenido del archivo no coincide con el tipo declarado o el archivo está dañado.",
  "code": "INVALID_FILE_CONTENT"
}
```

con estado `400`. El archivo **no llega al almacenamiento**.

### Tipos permitidos (resumen)

| Categoría | MIME / extensiones |
|---|---|
| Imágenes | JPEG, PNG, WebP, GIF, BMP, TIFF. |
| Documentos | PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX, TXT. |
| Audio | MP3, WAV. |
| Video | MP4, MOV, AVI. |
| Comprimidos | ZIP, RAR. |

La tabla completa con la comprobación de cada firma está en [`../../selerium-backend/docs/ARCHIVOS.md`](../../selerium-backend/docs/ARCHIVOS.md).

**Ejemplo de por qué importa:** un PNG válido llamado `foto.html` se rechaza porque la extensión no corresponde al MIME. Así no se puede servir luego como HTML.

**Límite:** esto valida la **firma**, no es un antivirus ni un análisis profundo. Para producción se recomienda añadir ClamAV u otro escaneo antes de publicar.

---

## 10. Qué se guarda en Firestore

### Entrega (`submissions`)

| Campo | Ejemplo | Nota |
|---|---|---|
| `assignmentId` | `abc123` | Tarea. |
| `studentId` | `uid_alumno` | Alumno. |
| `fileUrl` | `http://localhost:3000/files/...` | Canónica, **sin firma**. |
| `storagePath` | `tareas/abc123/uid_alumno/1730000000000_ensayo.pdf` | Ruta relativa. |
| `fileName` | `1730000000000_ensayo.pdf` | Nombre saneado. |
| `mimeType` | `application/pdf` | MIME declarado y validado. |
| `size` | `245678` | Bytes. |
| `submittedAt` | `Timestamp` | Fecha de entrega. |
| `grade` | `9.5` | Nota o `null`. |
| `feedback` | `Buen trabajo` | Máximo 2000 caracteres. |
| `isLate` | `false` | Calculado contra `dueDate`. |
| `isDeleted` | `false` | Borrado lógico. |

### Recurso de biblioteca (`libraryResources`)

| Campo | Ejemplo |
|---|---|
| `title` | `Guía de álgebra` |
| `description` | `Material de apoyo` |
| `type` | `apunte` |
| `courseId` | `curso_matematicas_101` |
| `uploadedBy` | `uid_profesor` |
| `fileUrl` | URL canónica o enlace externo |
| `storagePath` | `biblioteca/curso_matematicas_101/...` o `null` |
| `fileName` / `storedFileName` | Nombre visible / nombre saneado |
| `mimeType` / `size` / `format` | Metadatos |
| `isDeleted` | Borrado lógico |

**Recurso externo:** si el profesor envía `fileUrl` (YouTube, Drive), no hay `storagePath`; la API no lo descarga ni lo firma.

---

## 11. Producción: checklist

- [ ] `FTP_SECURE=true`.
- [ ] `FTP_TLS_STRICT=true`.
- [ ] Certificado de una CA pública (Let's Encrypt) o corporativa.
- [ ] Si la CA es interna: `export NODE_EXTRA_CA_CERTS=/ruta/a/ca-interna.pem` antes de arrancar Node.
- [ ] Firewall: puerto 21 + rango pasivo (`pasv_min_port`–`pasv_max_port`, en este entorno `30000-30100`).
- [ ] No publicar el puerto FTP a Internet si backend y archivos están en la misma red privada.
- [ ] `allow_anon_ssl=NO`, `force_local_logins_ssl=YES`, `force_local_data_ssl=YES`.
- [ ] Renovar el certificado antes de que caduque y reiniciar vsftpd.
- [ ] `FILES_STATIC_PATH` con permisos de lectura para Node.
- [ ] `/files` validado por el backend o por nginx; nunca servido en crudo.
- [ ] Copias de seguridad del directorio de archivos y de Firestore.
- [ ] Antivirus/escaneo de subidas (recomendado).
- [ ] Rotar `FILES_SIGNING_SECRET` si se filtra.

---

## 12. Riesgos y limitaciones

| Tema | Realidad | Mejora |
|---|---|---|
| FTPS vs SFTP | Se usa **FTPS explícito** (AUTH TLS sobre FTP), no SFTP/SSH. | Si la institución exige SFTP, añadir driver con `ssh2-sftp-client`. |
| Certificado local autofirmado | `FTP_TLS_STRICT=false` en desarrollo. | Certificado real + `true` en producción. |
| `/files` sin firma | Sería un bypass total. | Mantener el middleware o `secure_link` en nginx. |
| Sin antivirus | Un archivo permitido podría contener malware. | ClamAV u otro escaneo. |
| Subidas en memoria | 10 MB por request; concurrencia alta consume RAM. | Streaming a temporal o límite de concurrencia. |
| Una conexión por operación | Simple, pero no óptimo con muchas subidas simultáneas. | Pool de conexiones. |
| Sin cuotas por usuario/curso | Un usuario podría llenar el volumen. | Cuotas y monitoreo. |
| Sin ciclo de vida | Los archivos borrados lógicamente pueden quedar si falla la limpieza. | Job de reconciliación. |
| Sin CDN | Todas las descargas pasan por el backend. | Servir estáticos desde CDN con URLs firmadas. |

---

## 13. Cómo explicarlo en 30 segundos

> \"Los archivos no se guardan en Firestore: se guardan con un driver intercambiable, disco local en desarrollo o FTPS en la maqueta. La subida pasa por Multer en memoria, se valida por MIME, extensión y magic bytes, y luego el driver la escribe. Firestore solo guarda metadatos y la ruta. El navegador nunca habla FTP: descarga por HTTP desde `/files` con una URL firmada que caduca en una hora. Sin firma válida, el backend responde 403 y no revela si el archivo existe. Todo el flujo FTPS se probó de extremo a extremo: 32 de 32 comprobaciones.\"

## 14. Preguntas probables

**¿Por qué FTP y no Firebase Storage?**
Por control institucional y porque el proyecto quería practicar un servidor de archivos propio. El driver es intercambiable: migrar a S3 o Firebase Storage no obligaría a tocar los controladores.

**¿El navegador sube por FTP?**
No. El navegador sube por HTTP `multipart/form-data` al backend; el backend habla FTPS con el servidor de archivos. El navegador solo descarga por HTTP.

**¿Qué pasa si alguien comparte la URL de descarga?**
Funciona hasta que expira (1 h por defecto). Es un enlace *bearer*: quien lo tenga puede usarlo. Se puede acortar el TTL o añadir autenticación adicional, pero encarece la experiencia.

**¿Por qué no se puede adivinar la URL?**
La firma HMAC impide alterar la ruta o la expiración. Sin el secreto no se puede generar una firma válida. Además, no se revela si el archivo existe.

**¿Se validan los archivos?**
Sí: MIME declarado, extensión y magic bytes. No es un antivirus. Un PDF malicioso con estructura PDF válida pasaría; por eso recomendamos ClamAV en producción.

**¿Qué pasa si Firestore falla después de subir?**
El controlador borra el archivo recién subido. Es una compensación, no una transacción distribuida.

**¿Dónde están los archivos en el servidor?**
Con FTPS local, bajo `/srv/ftp/selerium/...`; con driver local, bajo `selerium-backend/storage/`. Firestore guarda la ruta relativa, no la absoluta.

**¿Qué pasa si cambio de driver?**
Los archivos antiguos no se migran solos. Habría que copiarlos y actualizar `storagePath` o mantener ambos destinos durante la transición.

---

## 15. Enlaces

- Anterior: [`05_Autenticacion_y_Roles.md`](05_Autenticacion_y_Roles.md)
- Siguiente: [`07_Puesta_en_Marcha_y_Pruebas.md`](07_Puesta_en_Marcha_y_Pruebas.md)
- Documento técnico original: [`../../selerium-backend/docs/FTPS.md`](../../selerium-backend/docs/FTPS.md)
- URLs firmadas: [`../../selerium-backend/docs/ARCHIVOS.md`](../../selerium-backend/docs/ARCHIVOS.md)
- Backend: [`04_Backend.md`](04_Backend.md)
