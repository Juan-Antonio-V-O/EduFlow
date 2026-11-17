# EduFlow / Selerium

Plataforma académica con backend Node.js + Express + Firestore y frontend HTML,
CSS y JavaScript sin bundler.

## Estructura

```
EduFlow/
├── selerium-backend/        API, reglas de negocio, tests y documentación
├── selerium-frontend/       Vistas estáticas del alumno, profesor y registro
├── Tratado/                 Bitácoras y documentación de seguimiento
└── index.html               Redirección de entrada
```

## Requisitos

- Node.js 20 o superior (probado con Node 22).
- npm.
- Una cuenta de servicio de Firebase con Firestore y Authentication.
- Opcional para archivos por FTPS: servidor vsftpd accesible.

## Arranque rápido del backend

```bash
cd selerium-backend
npm install
cp .env.example .env
```

Edita `.env` antes de arrancar:

```dotenv
MOCK_MODE=false
JWT_SECRET=<cadena aleatoria de al menos 32 caracteres>
FIREBASE_SERVICE_ACCOUNT_PATH=./src/config/serviceAccountKey.json
```

Genera el secreto con:

```bash
openssl rand -hex 32
```

Coloca la clave de la cuenta de servicio en la ruta indicada. El archivo
`serviceAccountKey.json` está ignorado por Git y **nunca** debe subirse.

Para desarrollo sin Firestore:

```dotenv
MOCK_MODE=true
STORAGE_DRIVER=local
```

Arranca:

```bash
npm run dev     # nodemon
npm start       # proceso normal
```

La API queda en `http://localhost:3000`.

## Variables principales

| Variable | Uso |
|---|---|
| `PORT` | Puerto HTTP. Por defecto `3000`. |
| `MOCK_MODE` | `true` desactiva Firebase y devuelve datos simulados en auth. |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | Ruta del JSON de la cuenta de servicio. |
| `JWT_SECRET` | Firma de tokens. Mínimo 32 caracteres. |
| `JWT_EXPIRES_IN` | Vigencia del token (`8h`, `30m`, `7d`...). |
| `LOG_LEVEL` | `debug`, `info`, `warn` o `error`. |
| `LOG_FORMAT` | `text` para desarrollo o `json` para producción. |
| `CORS_ORIGINS` | Lista separada por comas. Vacío = solo localhost/127.0.0.1. |
| `STORAGE_DRIVER` | `local`, `ftp` (con FTPS) o `s3` reservado. |
| `LOCAL_STORAGE_PATH` | Carpeta de archivos con driver local. |
| `FILES_BASE_URL` | URL pública de descarga, por ejemplo `http://localhost:3000/files`. |
| `FILES_SIGNING_SECRET` | Secreto HMAC de URLs firmadas. Si falta, usa `JWT_SECRET`. |
| `FILES_URL_TTL_SECONDS` | Vigencia de las URLs de descarga. Por defecto `3600`. |
| `FTP_HOST`, `FTP_PORT`, `FTP_USER`, `FTP_PASSWORD` | Servidor FTPS. |
| `FTP_SECURE` | `true` activa FTPS explícito. |
| `FTP_TLS_STRICT` | `true` valida el certificado; en local autofirmado, `false`. |
| `MAX_FILE_SIZE_MB` | Límite por archivo. Por defecto `10`. |

## Tests

```bash
cd selerium-backend
npm test
```

La suite usa `node:test`, `MOCK_MODE=true`, almacenamiento temporal y un JWT de
prueba. No toca Firestore ni el FTPS real. Cubre:

- modelo de usuario y normalización;
- logger con `LOG_LEVEL` y `LOG_FORMAT`;
- validación zod de auth, cursos, tareas, entregas y biblioteca;
- autenticación, activación y permisos por rol;
- URLs firmadas y descarga protegida en `/files`;
- validación de contenido por magic bytes;
- errores uniformes y rutas inexistentes.

## API y documentación

- Contrato OpenAPI: [`selerium-backend/docs/openapi.yaml`](selerium-backend/docs/openapi.yaml)
- Autenticación: [`AUTH.md`](selerium-backend/docs/AUTH.md)
- Perfil: [`API_PERFIL.md`](selerium-backend/docs/API_PERFIL.md)
- Cursos: [`API_CURSOS.md`](selerium-backend/docs/API_CURSOS.md)
- Inscripciones: [`API_INSCRIPCIONES.md`](selerium-backend/docs/API_INSCRIPCIONES.md)
- Tareas y calificaciones: [`API_TAREAS.md`](selerium-backend/docs/API_TAREAS.md)
- Biblioteca: [`API_BIBLIOTECA.md`](selerium-backend/docs/API_BIBLIOTECA.md)
- Archivos y URLs firmadas: [`ARCHIVOS.md`](selerium-backend/docs/ARCHIVOS.md)
- FTPS local: [`FTPS.md`](selerium-backend/docs/FTPS.md)

### Importar en Postman

1. En Postman: **Import → File**.
2. Selecciona `selerium-backend/docs/openapi.yaml`.
3. Ajusta la variable `baseUrl` al host del backend.
4. Ejecuta `POST /api/auth/login`, copia el `token` y configúralo como Bearer
   Token en la colección.

## Frontend

El frontend es estático y no necesita compilación. Desde `selerium-frontend/`:

```bash
python3 -m http.server 5500
```

Abre `http://localhost:5500`. El cliente usa por defecto
`http://<host-actual>:3000` para llamar a la API. Se puede sobreescribir antes
de cargar `api.js`:

```html
<script>
  window.SELERIUM_API_URL = 'http://localhost:3000';
</script>
```

CORS acepta `localhost` y `127.0.0.1` en cualquier puerto. Para otros orígenes,
configura `CORS_ORIGINS`.

### Menú compartido y navegación móvil

Todas las vistas cargan `src/js/shared/sidebar.js` y
`src/assets/styles/navigation.css`, que generan el mismo menú lateral y marcan
la sección activa. En pantallas de hasta `900px` de ancho o `520px` de alto, el
menú se convierte en un drawer con hamburguesa, overlay, cierre con `Escape`,
foco atrapado y el logout fijo al pie. Las tablas de horario, calendario y
calificaciones se desplazan horizontalmente con la primera columna fija cuando
corresponde. El detalle de la adaptación está en
[la bitácora móvil](<Tratado/Bitacoras_Desarrolladores/2026-11-16 Adaptación móvil del frontend.md>).

## Archivos

- Las subidas se reciben con `multipart/form-data` y se validan por MIME,
  extensión y firma real (magic bytes).
- El navegador descarga siempre por HTTP desde `/files`.
- Las URLs de descarga son firmadas y temporales; sin firma o con la firma
  vencida responden `403 FILE_URL_INVALID`.
- En local se puede usar `STORAGE_DRIVER=local`.
- Para FTPS, sigue `docs/FTPS.md`. En producción usa `FTP_SECURE=true` y
  `FTP_TLS_STRICT=true` con un certificado válido.

## Seguridad

- No subas `.env`, `serviceAccountKey.json` ni certificados privados.
- Rota `JWT_SECRET` y `FILES_SIGNING_SECRET` si se filtran.
- En producción no uses `MOCK_MODE=true`.
- Configura `CORS_ORIGINS` con los dominios reales.
- Revisa las vulnerabilidades reportadas por `npm audit` antes de actualizar
  dependencias; no ejecutes `npm audit fix --force` sin probar la suite.
