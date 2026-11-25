Relaciones: [[Componentes_y_Vistas]], [[Arquitectura_FE]], [[Guía para ver las vistas en Windows]]

---

# Guía del enlace público para teléfonos

Esta guía explica cómo levantar, reiniciar y detener el **enlace público** que permite al equipo ver las vistas de Selerium desde cualquier teléfono, sin instalar nada y sin estar en la misma red.

> [!important]
> Es solo una **vista de diseño**. No hay login real, ni datos de Firestore, ni acceso al backend. Tareas y Clases pueden mostrar un aviso de conexión; es normal.

## Enlace actual

```text
https://payments-hosted-packages-epson.trycloudflare.com/
```

> [!warning]
> Esta URL es **temporal**. Cambia cada vez que se reinicia el túnel. Si deja de abrir, ejecutar `start.sh` y compartir la URL nueva que imprima.

## Cómo lo usa el equipo

1. Abren el enlace en Chrome o Safari del teléfono.
2. Tocan **“Entrar como alumno”** o **“Entrar como profesor”**.
3. Navegan con el menú lateral.

No necesitan cuenta, ni instalar una app, ni estar en la red local. Pueden usar datos móviles.

## Reiniciar el enlace

Después de reiniciar el equipo, o si el enlace deja de abrir, ejecutar en una terminal:

```bash
~/.local/share/selerium-preview/start.sh
```

El script:

1. Detiene cualquier instancia anterior.
2. Levanta el servidor seguro en `http://127.0.0.1:5501`.
3. Abre un túnel público de Cloudflare.
4. **Imprime la nueva URL pública** al final.

Copiar esa URL y pasarla al equipo.

> [!tip]
> `start.sh` también sirve como “reiniciar”: se puede ejecutar aunque ya haya una instancia corriendo.

## Detener el enlace

```bash
~/.local/share/selerium-preview/stop.sh
```

Esto apaga el servidor de vista previa y el túnel. El enlace deja de funcionar.

## Archivos del proyecto

Todo vive en `~/.local/share/selerium-preview/` (fuera de `/tmp`, sobrevive a los reinicios):

| Archivo | Función |
|---|---|
| `start.sh` | Inicia o reinicia el servidor y el túnel. |
| `stop.sh` | Detiene ambos procesos. |
| `server.js` | Servidor estático seguro, solo escucha en `127.0.0.1:5501`. |
| `preview.html` | Página de entrada con los botones de alumno y profesor. |
| `cloudflared` | Binario del túnel de Cloudflare. |
| `url.txt` | Última URL pública generada. |
| `server.log` | Registro del servidor de vista previa. |
| `tunnel.log` | Registro del túnel (aquí aparece la URL). |
| `README.md` | Resumen rápido de uso. |

## Qué expone y qué no

- Solo se publica la carpeta `selerium-frontend`.
- El servidor bloquea archivos y carpetas ocultas: `.env`, `.git/config`, etc.
- No se publica el backend (`3000`), ni Firestore, ni `serviceAccountKey.json`.
- No se debe compartir el puerto `5500` (Live Server), porque ese sí sirve la raíz del repositorio y puede filtrar archivos sensibles.

## Verificar que está corriendo

```bash
pgrep -af '[c]loudflared tunnel'
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:5501/
```

Debe aparecer el proceso del túnel y un `200`.

## Problemas comunes

| Problema | Solución |
|---|---|
| El enlace no abre | Verificar que el equipo esté encendido y ejecutar `start.sh`. |
| El enlace abre pero Tareas o Clases fallan | Es normal: esas vistas consultan la API y aquí no hay backend. |
| El puerto 5501 está ocupado | `start.sh` lo libera solo. Si persiste, revisar `server.log`. |
| La URL cambió | Es esperado en el túnel gratuito. Compartir la nueva. |
| El túnel no imprime URL | Revisar `~/.local/share/selerium-preview/tunnel.log`. |
| Se quiere una URL fija | Requiere un túnel con nombre de Cloudflare (cuenta y dominio) o Tailscale. |

## Notas

- El túnel gratuito de Cloudflare es **efímero**: la URL cambia en cada reinicio.
- El equipo solo necesita un navegador; no requiere instalar nada.
- No compartir credenciales, `.env` ni `serviceAccountKey.json`.
