# FTPS — Selerium Backend

Documento de operación del almacenamiento FTPS explícito (AUTH TLS) entre el
backend y vsftpd.

> El navegador **nunca** habla FTP/FTPS. Descarga por HTTP desde `/files` con
> una URL firmada (`docs/ARCHIVOS.md`). FTPS protege solo el tramo
> backend ↔ servidor de archivos.

## Qué se activó

- vsftpd exige TLS para el login y para el canal de datos.
- El backend usa `basic-ftp` con `FTP_SECURE=true`.
- Certificado autofirmado local con SAN `DNS:localhost` e `IP:127.0.0.1`.
- `FTP_TLS_STRICT=false` en local porque el certificado es autofirmado.
- En producción se debe usar un certificado real y `FTP_TLS_STRICT=true`.

## Configuración local

### 1. Generar el certificado y configurar vsftpd

```bash
sudo ./configurar-ftps.sh
```

El script:

1. Genera `/etc/pki/tls/certs/selerium-ftp.crt` y
   `/etc/pki/tls/private/selerium-ftp.key` si no existen.
2. Hace copia de `/etc/vsftpd/vsftpd.conf`.
3. Añade un bloque idempotente con TLS 1.2/1.3 y `AUTH TLS`.
4. Reinicia vsftpd si estaba activo.

Para regenerar el certificado:

```bash
sudo ./configurar-ftps.sh --force
```

### 2. Variables del backend

En `selerium-backend/.env`:

```env
STORAGE_DRIVER=ftp
FTP_HOST=127.0.0.1
FTP_PORT=21
FTP_USER=ftpselerium
FTP_PASSWORD=...
FTP_SECURE=true
FTP_TLS_STRICT=false
FTP_BASE_PATH=/
FTP_TIMEOUT_MS=10000
FTP_VERBOSE=false
```

### 3. Arrancar el entorno

```bash
./ftp-server.sh start
```

El script comprueba que el certificado exista cuando `FTP_SECURE=true` y
muestra el estado de FTPS en `./ftp-server.sh status`.

## Verificación

### Handshake TLS

```bash
openssl s_client -starttls ftp -connect 127.0.0.1:21 \
  -CAfile /etc/pki/tls/certs/selerium-ftp.crt
```

Debe mostrar `Verify return code: 0 (ok)` y el certificado con
`Subject Alternative Name: DNS:localhost, IP Address:127.0.0.1`.

### Validación estricta del certificado

El backend local usa `FTP_TLS_STRICT=false` porque el certificado es
autofirmado. Para comprobar que el certificado es válido con validación
estricta:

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

### Subida y borrado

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

### Entrega real por la API

Prueba de extremo a extremo ejecutada el **15-nov-2026** con un backend
temporal en `:3999` y `MOCK_MODE=false`:

1. Arranque con `PORT=3999 MOCK_MODE=false FILES_BASE_URL=http://localhost:3999/files`.
2. `POST /api/tareas/entregar` con el JWT de un alumno inscrito y un PDF válido.
3. Respuesta `201` con `storagePath` y `fileUrl` firmada.
4. El archivo quedó visible por FTPS estricto (CA local) y en
   `/srv/ftp/selerium/...`.
5. `GET` de la URL firmada: `200`, `application/pdf` y bytes idénticos al PDF.
6. Sin firma o con la firma alterada: `403 FILE_URL_INVALID`.
7. Firestore guardó la URL canónica sin firma, el MIME y el tamaño; la
   respuesta entregó la URL firmada.
8. Limpieza: se borraron la entrega y el archivo; Firestore volvió al
   número inicial de entregas y el directorio remoto quedó sin restos.

Resultado: **32/32 comprobaciones correctas**. El flujo completo
alumno → API → FTPS → Firestore → `/files` quedó verificado.

### FTP plano rechazado

Con `force_local_logins_ssl=YES`, un cliente sin TLS debe recibir un error
`530 Non-anonymous sessions must use encryption`. Esto confirma que no se
puede degradar a FTP plano.

## Producción

- Usa un certificado de una CA pública (Let's Encrypt) o corporativa.
- Configura `FTP_TLS_STRICT=true`.
- Si la CA es interna, exporta su cadena antes de arrancar Node:

  ```bash
  export NODE_EXTRA_CA_CERTS=/ruta/a/ca-interna.pem
  ```

- Abre en el firewall el puerto 21 y el rango pasivo configurado en vsftpd
  (`pasv_min_port`/`pasv_max_port`, en este entorno `30000-30100`).
- No publiques el puerto FTP a Internet si el backend y el servidor de archivos
  están en la misma red privada.
- Renueva el certificado antes de que caduque y reinicia vsftpd.
- Mantén `allow_anon_ssl=NO`, `force_local_logins_ssl=YES` y
  `force_local_data_ssl=YES`.

## Diagnóstico

| Síntoma | Causa probable | Solución |
|---|---|---|
| `530 Non-anonymous sessions must use encryption` | Cliente con `secure=false`. | Usa `FTP_SECURE=true`. |
| `self-signed certificate` / `UNABLE_TO_VERIFY_LEAF_SIGNATURE` | Certificado autofirmado con `FTP_TLS_STRICT=true`. | En local usa `FTP_TLS_STRICT=false`; en producción instala un certificado de confianza. |
| `FTP_CONNECT` al subir | vsftpd detenido, certificado inexistente o permisos de la clave. | `./ftp-server.sh status`, `journalctl -u vsftpd -n 50`, revisa `rsa_cert_file` y `rsa_private_key_file`. |
| El login funciona pero la subida se queda colgada | Rango pasivo bloqueado. | Abre `30000-30100/tcp` o ajusta `pasv_min_port`/`pasv_max_port`. |
| `vsftpd` no arranca tras el cambio | Error de sintaxis o certificado ilegible. | `vsftpd` valida al arrancar; revisa `journalctl -u vsftpd -n 50` y la copia `.bak-ftps-*`. |
| SELinux bloquea la lectura del certificado | Contexto incorrecto. | `sudo restorecon -F /etc/pki/tls/certs/selerium-ftp.crt /etc/pki/tls/private/selerium-ftp.key` y `sudo setsebool -P ftpd_full_access on`. |

## Archivos relevantes

| Archivo | Función |
|---|---|
| `configurar-ftps.sh` | Genera el certificado y configura vsftpd. |
| `ftp-server.sh` | Arranque, parada y estado del entorno; valida el certificado. |
| `selerium-backend/src/config/storage.config.js` | Lee `FTP_SECURE` y `FTP_TLS_STRICT`. |
| `selerium-backend/src/services/storage/ftp.storage.js` | Conexión FTPS con `basic-ftp`. |
| `selerium-backend/docs/ARCHIVOS.md` | Descargas HTTP firmadas. |
