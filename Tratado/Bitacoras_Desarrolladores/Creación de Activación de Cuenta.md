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