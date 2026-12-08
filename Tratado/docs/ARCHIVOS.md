# Descarga de archivos — URLs firmadas

Documento para el equipo de Frontend y para operaciones. Los archivos internos
(entregas y recursos de biblioteca) ya **no** se pueden descargar de forma
anónima desde `/files`.

## 1. Cómo funciona

Cuando un endpoint devuelve un archivo interno, el campo `fileUrl` incluye una
firma temporal:

```
http://localhost:3000/files/tareas/<tareaId>/<alumnoId>/<archivo>.pdf?exp=1794747027&sig=5Kq...
```

- `exp`: expiración en segundos epoch.
- `sig`: HMAC-SHA256 de `"<ruta>\n<exp>"` con `FILES_SIGNING_SECRET`.

La URL se puede abrir directamente con `<a href>`, `<img>` o `<video>`; no
hace falta enviar `Authorization`. El JWT **no** viaja en la URL.

El backend valida la firma en `/files` antes de servir el archivo. Sin firma,
con la firma alterada o con la URL vencida responde:

```json
{
  "success": false,
  "message": "El enlace de descarga no es válido o expiró. Vuelve a abrir el recurso desde la aplicación.",
  "code": "FILE_URL_INVALID"
}
```

con estado `403`. No se revela si el archivo existe o no.

## 2. Vigencia

- Por defecto cada URL dura **1 hora** (`FILES_URL_TTL_SECONDS=3600`).
- Si el usuario deja la página abierta y la URL caduca, el frontend debe
  volver a consultar el endpoint (`GET /api/tareas`, `GET /api/biblioteca`,
  etc.) para obtener una URL nueva. No hay que guardar `fileUrl` en
  `localStorage`: siempre se usa la que devuelve la API.
- Rotar `FILES_SIGNING_SECRET` invalida todas las URLs emitidas.

## 3. Configuración

| Variable | Obligatoria | Descripción |
|---|---|---|
| `FILES_BASE_URL` | No | Base pública de descarga. Por defecto `http://localhost:3000/files`. |
| `FILES_SIGNING_SECRET` | Recomendada | Secreto HMAC (mínimo 32 caracteres). Si se omite, se usa `JWT_SECRET`. |
| `FILES_URL_TTL_SECONDS` | No | Vigencia en segundos. Por defecto `3600`. |
| `FILES_STATIC_PATH` | Con FTP | Carpeta física que Express publica en `/files`. |
| `FTP_SECURE` | Con FTP | `true` activa FTPS explícito (AUTH TLS). |
| `FTP_TLS_STRICT` | Con FTPS | `true` valida el certificado del servidor; en local autofirmado se usa `false`. |

Generar un secreto dedicado:

```bash
openssl rand -hex 32
```

## 4. Qué controla el acceso

La firma solo demuestra que la URL fue emitida por el backend. El control de
quién puede ver el archivo ocurre **antes** de firmar:

- **Entregas:** el alumno solo recibe las suyas; el profesor solo las de sus
  tareas.
- **Biblioteca:** el alumno recibe los recursos de sus cursos; el profesor,
  los que él subió.

Por eso es importante no emitir `fileUrl` desde consultas que no hayan
validado permisos.

## 5. Enlaces externos

Los recursos de biblioteca con `fileUrl` externa (YouTube, Drive, etc.) no
tienen `storagePath` y se devuelven sin firma. La API no los descarga ni los
valida.

## 6. Producción

El tramo backend ↔ servidor de archivos debe usar **FTPS con validación de
certificado** (`FTP_SECURE=true`, `FTP_TLS_STRICT=true`). En local se usa un
certificado autofirmado y `FTP_TLS_STRICT=false`; el procedimiento completo
está en `docs/FTPS.md`.

Si nginx sirve `/files` directamente, debe validar la misma firma antes de
entregar el archivo:

- proxy de `/files` al backend (opción más simple), o
- `secure_link` de nginx con el mismo algoritmo HMAC.

Servir la carpeta con `location /files/ { root ...; }` sin validación anularía
esta protección.

## 7. Validación de contenido en subidas

Desde el **15-nov-2026**, las rutas que reciben archivos
(`POST /api/tareas/entregar` y `POST /api/biblioteca`) validan tres cosas
antes de guardar:

1. El **MIME declarado** está en la lista permitida (`fileFilter.middleware.js`).
2. La **extensión** del nombre original corresponde a ese MIME.
3. La **firma real** del contenido (magic bytes) corresponde al MIME.

Si algo no coincide, la respuesta es:

```json
{
  "success": false,
  "message": "El contenido del archivo no coincide con el tipo declarado o el archivo está dañado.",
  "code": "INVALID_FILE_CONTENT"
}
```

con estado `400`. El archivo no llega al almacenamiento.

| MIME | Extensiones | Comprobación adicional |
|---|---|---|
| `image/jpeg` | `.jpg`, `.jpeg` | Firma JPEG. |
| `image/png` | `.png` | Firma PNG. |
| `image/webp` | `.webp` | RIFF + `WEBP`. |
| `image/gif` | `.gif` | `GIF87a`/`GIF89a`. |
| `image/bmp` | `.bmp` | `BM`. |
| `image/tiff` | `.tif`, `.tiff` | TIFF little/big endian. |
| `application/pdf` | `.pdf` | `%PDF-`. |
| `application/msword` | `.doc` | OLE2 + stream `WordDocument`. |
| `application/vnd.ms-excel` | `.xls` | OLE2 + stream `Workbook`/`Book`. |
| `application/vnd.ms-powerpoint` | `.ppt` | OLE2 + stream `PowerPoint Document`. |
| `...wordprocessingml.document` | `.docx` | ZIP con `word/document.xml`. |
| `...spreadsheetml.sheet` | `.xlsx` | ZIP con `xl/workbook.xml`. |
| `...presentationml.presentation` | `.pptx` | ZIP con `ppt/presentation.xml`. |
| `text/plain` | `.txt` | UTF-8 válido, sin NUL ni controles binarios. |
| `audio/mpeg` | `.mp3` | `ID3` o trama MPEG. |
| `audio/wav` | `.wav` | RIFF + `WAVE`. |
| `video/mp4` | `.mp4` | ISO BMFF (`ftyp`). |
| `video/quicktime` | `.mov` | ISO BMFF con marca `qt  `. |
| `video/x-msvideo` | `.avi` | RIFF + `AVI `. |
| `application/zip` | `.zip` | ZIP con directorio central válido. |
| `application/x-rar-compressed` | `.rar` | Firma RAR4/RAR5. |

> Un PNG válido llamado `foto.html` se rechaza porque la extensión no
> corresponde al MIME. Esto evita que el archivo se sirva luego como HTML.
> Los `.txt` deben estar en UTF-8; una codificación ANSI se rechaza.

La validación es de **firma**, no un antivirus ni un análisis profundo del
contenido. Para producción se recomienda añadir un escaneo antimalware
(por ejemplo ClamAV) antes de publicar el archivo.

## 8. Compatibilidad

- `fileUrl` guardado en Firestore sigue siendo la URL canónica **sin firma**.
- La API genera una URL firmada nueva al serializar cada respuesta.
- Los documentos antiguos que solo tengan `storagePath` también se firman.
- Los documentos antiguos sin `storagePath` conservan su `fileUrl` externa.
