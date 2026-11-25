Relaciones: [[Componentes_y_Vistas]], [[Arquitectura_FE]], [[Guía del enlace público para teléfonos]]

---

# Guía para ver las vistas de Selerium en Windows

Esta guía sirve para **revisar el diseño y navegar las vistas del frontend** sin encender el backend, sin Firestore y sin usar el archivo `.env`.

> [!important]
> Es solo para revisión visual. No sirve para probar el login real, subir archivos ni consultar datos reales.

## Antes de empezar

- Tener el repositorio clonado.
- Tener **Python** instalado. Verificar en PowerShell:

```powershell
py --version
```

- No hace falta encender el backend ni tener credenciales de Firebase.

## Paso 1: Abrir la carpeta del frontend

Abrir PowerShell dentro de:

```text
C:\ruta\al\repositorio\selerium-frontend
```

La forma más fácil es abrir la carpeta en el Explorador de Windows, hacer clic derecho y elegir **“Abrir en Terminal”**.

También se puede hacer manualmente:

```powershell
cd "C:\ruta\al\repositorio\selerium-frontend"
```

## Paso 2: Levantar el servidor

Ejecutar:

```powershell
py -m http.server 5500
```

Debe aparecer algo como:

```text
Serving HTTP on :: port 5500
```

> [!warning]
> No cerrar esa ventana. Si se cierra, se apaga el servidor.

## Paso 3: Abrir la página

En Chrome o Edge, abrir:

```text
http://localhost:5500
```

Debe aparecer la pantalla de inicio de sesión de Selerium.

## Paso 4: Abrir la consola del navegador

Presionar `F12` y entrar a la pestaña **Console**.

## Paso 5: Ver las vistas de alumno

Pegar este código en la consola y presionar `Enter`:

```js
sessionStorage.setItem('token', 'preview');
sessionStorage.setItem('user', JSON.stringify({
  name: 'Vista previa',
  email: 'preview@local',
  role: 'student',
  matricula: 'A0000000'
}));
location.href = 'Templates/Alumnos/inicio.html';
```

Se abrirá el inicio del alumno. Desde ahí se puede navegar con el menú lateral.

## Paso 6: Ver las vistas de profesor

Volver a:

```text
http://localhost:5500
```

Abrir de nuevo la consola con `F12` y pegar:

```js
sessionStorage.setItem('token', 'preview');
sessionStorage.setItem('user', JSON.stringify({
  name: 'Vista previa',
  email: 'preview@local',
  role: 'teacher',
  matricula: 'P0000000'
}));
location.href = 'Templates/Profesores/inicio.html';
```

Se abrirá el inicio del profesor.

## Qué se puede ver

Se ven completas:

- Inicio del alumno
- Horario
- Calendario
- Calificaciones
- Biblioteca
- Comunicación
- Inicio del profesor

Pueden mostrar error de conexión:

- Tareas
- Clases

Eso es normal porque esas vistas consultan la API y en este modo no hay backend.

## Para detener el servidor

En la ventana de PowerShell donde está corriendo, presionar:

```text
Ctrl + C
```

---

# Si `py` no funciona

## Opción A: Instalar Python

Descargarlo de:

```text
https://www.python.org/downloads/
```

Al instalarlo, marcar la opción:

```text
Add python.exe to PATH
```

Después cerrar y abrir PowerShell de nuevo.

## Opción B: Usar Live Server de VS Code

1. Abrir VS Code.
2. Instalar la extensión **Live Server** de Ritwick Dey.
3. Abrir **solo la carpeta** `selerium-frontend`.
4. Abrir `index.html`.
5. Clic derecho → **Open with Live Server**.
6. Usar la URL que se abra, normalmente:

```text
http://127.0.0.1:5500
```

> [!warning]
> No usar Python y Live Server al mismo tiempo si ambos intentan usar el puerto 5500. Elegir uno.

---

# Problemas comunes

| Problema | Solución |
|---|---|
| `py` no se reconoce | Instalar Python marcando “Add python.exe to PATH”, o usar Live Server. |
| `python3` no se reconoce | En Windows usar `py`, no `python3`. |
| `Address already in use` | El puerto 5500 está ocupado. Usar `py -m http.server 5501` y abrir `http://localhost:5501`. |
| No carga la página | Verificar que el servidor esté corriendo y que se esté dentro de `selerium-frontend`. |
| Los regresa al login | Revisar que no haya un backend u otro servicio en el puerto 3000. Si lo hay, detenerlo y volver a pegar el script. |
| Se pierde la sesión | `sessionStorage` vive por pestaña. Si se abre otra pestaña, volver a pegar el script. |
| Tareas o Clases muestran error | Es normal sin backend; el resto de vistas sí se ven. |

---

# Importante

- Esta guía es **solo para revisar el diseño y navegar las vistas**.
- **No se necesita el `.env`**, ni Firestore, ni credenciales de Firebase.
- **No encender el backend** para este método, porque rechazaría el token de vista previa.
- No compartir el archivo `.env` ni `serviceAccountKey.json`.
