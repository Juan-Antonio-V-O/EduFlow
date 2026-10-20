Relaciones: [[@BK2_Antonio]].

#  Bitácora de Avances BackEnd - Módulo de Autenticación [[@BK2_Antonio]]
**Proyecto:** Selerium (EduFlow)  
**Fecha:** 16 de Octubre de 2026  
**Área:** BackEnd (Node.js + Express + Firebase Admin)  
**Estado:** ✅ Completado y listo para integración  

---

## 1. 📌 Resumen de Cambios Realizados

Se construyó y corrigió la arquitectura base del módulo de autenticación, asegurando buenas prácticas por capas (*Routes -> Controllers -> Services -> Config/Middlewares*):

1. **Soporte de Inicio de Sesión Dual (Correo o Matrícula):**
   - El sistema detecta automáticamente si el usuario ingresó con correo electrónico (por el `@`) o con matrícula.
   - Si es matrícula, se normaliza a mayúsculas y se valida el prefijo: `A` (Alumno) o `P` (Profesor).
2. **Control de Acceso por Rol (RBAC):**
   - Se validan los roles permitidos en la base de datos Firestore (`'Alumno'` y `'Profesor'`).
3. **Flujo de Primer Inicio de Sesión (Activación de Cuenta):**
   - Se implementó la lógica de cuentas no activadas (`isActivated: false`). Si es el primer ingreso del usuario, el sistema no entrega acceso directo, sino que solicita el cambio de contraseña inicial.
4. **Endpoint de Activación de Cuenta (`/api/auth/activate`):**
   - Permite al usuario establecer su nueva contraseña permanente en Firebase Authentication y actualiza su estado en Firestore a `isActivated: true`.
5. **Correcciones Técnicas y Estabilidad:**
   - Se configuraron los middlewares globales de `cors` y `express.json()`.
   - Se ajustó el middleware de validación de tokens añadiendo `next()` y corrigiendo la verificación con Firebase Admin (`auth.verifyIdToken`).
   - Se protegió la clave privada `serviceAccountKey.json` y dependencias en `.gitignore`.

---
# Variables de la BD

> - `name` _(string)_: Nombre completo del usuario (ej: `"Juan Pérez"`).
> - `email` _(string)_: Correo institucional en minúsculas (ej: `"juan@escuela.edu"`).
> - `matricula` _(string)_: Matrícula en mayúsculas (ej: `"A2024001"` o `"P9876543"`).
> - `role` _(string)_: `"Alumno"` o `"Profesor"` _(respetando mayúsculas/minúsculas)_.
> - `isActivated` _(boolean)_: `false` si es alumno nuevo que requiere activar cuenta, o `true` si ya está activo.
> - `createdAt` _(timestamp)_: Fecha de creación.

---

## 2. 🗂️ Archivos Intervenidos

| Archivo | Responsabilidad / Cambios |
| :--- | :--- |
| `index.js` | Punto de entrada del servidor, carga de `.env`, activación de CORS y registro de rutas globales. |
| `src/routes/auth.routes.js` | Definición de endpoints: `POST /login` y `POST /activate`. |
| `src/controllers/auth.controller.js` | Recepción de peticiones HTTP, validación de campos obligatorios y formateo de respuestas JSON. |
| `src/services/auth.service.js` | Lógica de negocio pesada: consultas a Firestore, validación de contraseñas y roles, y actualización en Firebase Auth. |
| `src/middlewares/auth.middlewares.js` | Interceptor para proteger rutas privadas según el JWT y rol del usuario. |
| `.gitignore` | Protección de `node_modules/` y `serviceAccountKey.json`. |

---

## 3. 🔌 Contrato de Integración: Guía para el equipo de FrontEnd

> [!IMPORTANT]
> **Base URL del BackEnd:** `http://localhost:3000/api/auth`  
> Todas las peticiones deben incluir la cabecera: `Content-Type: application/json`.

---

### Endpoint 1: Iniciar Sesión

- **Método:** `POST`
- **URL:** `http://localhost:3000/api/auth/login`

#### 📥 Datos que FrontEnd debe enviar (Body en JSON):
| Variable | Tipo | Requerido | Descripción |
| :--- | :--- | :--- | :--- |
| `identifier` | `string` | **Sí** | Correo institucional (`alumno@selerium.com`) **O** Matrícula (`A12345678` / `P98765432`). *(También se acepta la clave `email`)*. |
| `password` | `string` | **Sí** | Contraseña del usuario. |

**Ejemplo de Request:**
```json
{
  "identifier": "A2024001",
  "password": "PasswordProvisional123"
}
```

#### **Respuestas que devuelve el BackEnd:**

##### **Caso A: Cuenta normal (Ya activada) `[Status: 200 OK]`**

El FrontEnd debe redirigir al Dashboard principal según el rol.

```json
{
  "requiresActivation": false,
  "data": {
    "status": "SUCCESS",
    "message": "Inicio de sesión exitoso.",
    "user": {
      "uid": "abc123userDocId",
      "name": "Juan Pérez",
      "email": "juan.perez@selerium.com",
      "matricula": "A2024001",
      "role": "Alumno"
    }
  }
}
```

##### **Caso B: Primer inicio de sesión `[Status: 200 OK]`**

El FrontEnd **debe capturar el `userId`** y redirigir a la vista de _"Crear nueva contraseña"_.

```json
{
  "requiresActivation": true,
  "data": {
    "status": "REQUIERES_ACTIVACION",
    "message": "Primer inicio de sesión detectado. Debe cambiar su contraseña.",
    "userId": "abc123userDocId",
    "email": "juan.perez@selerium.com",
    "matricula": "A2024001",
    "role": "Alumno"
  }
}
##### **Caso C: Error en credenciales o datos `[Status: 400 Bad Request]`**
json
{
  "message": "Usuario no encontrado."
}
_(Otros posibles mensajes: `"Correo/Matrícula y contraseña son requeridos"`, `"Matrícula inválida. Debe iniciar con A (Alumno) o P (Profesor)."`, `"Acceso denegado: El rol '...' no tiene permiso de acceso."`)_.
```
---

### **Endpoint 2: Activar Cuenta / Cambio de Contraseña Inicial**

- **Método:** `POST`
- **URL:** `http://localhost:3000/api/auth/activate`

#### **📥 Datos que FrontEnd debe enviar (Body en JSON):**

|Variable|Tipo|Requerido|Descripción|
|---|---|---|---|
|`userId`|`string`|**Sí**|El ID del usuario recibido previamente en el login (`data.userId`).|
|`newPassword`|`string`|**Sí**|La nueva contraseña definitiva elegida por el usuario (mínimo 6 caracteres).|

**Ejemplo de Request:**

```json
{
  "userId": "abc123userDocId",
  "newPassword": "MiNuevaPasswordSegura2026!"
}
```

---
#### **📤 Respuestas que devuelve el BackEnd:**
##### **Caso A: Activación exitosa `[Status: 200 OK]`**
El FrontEnd puede mostrar un mensaje de éxito y redirigir al usuario al login.

```json
{
  "status": "ACTIVATED",

  "message": "Cuenta activada exitosamente. Ya puedes iniciar sesión con tu nueva contraseña."
}
```
##### **Caso B: Error de validación `[Status: 400 Bad Request]`**
```json
{
  "message": "La nueva contraseña debe tener al menos 6 caracteres.
}
_(O `"Esta cuenta ya ha sido activada anteriormente. Por favor, inicia sesión normalmente."`)_.
```
---

## **4. ⚠️ Reglas de Negocio Clave para FrontEnd**

1. **Detección de Identificador:**
    - Si el campo contiene `@`, se valida como formato correo.
    - Si no contiene `@`, el input debe sugerirse en mayúsculas y validar que empiece por:
        - `A` para Alumnos.
        - `P` para Profesores.
2. **Requisitos de Contraseña:**
    - Longitud mínima de **6 caracteres** obligatoria para Firebase Authentication.