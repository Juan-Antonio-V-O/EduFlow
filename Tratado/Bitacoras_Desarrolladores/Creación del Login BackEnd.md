Relaciones: [[@BK2_Antonio]].

---
# Bitácora de Desarrollador - [[@BK2_Antonio]]

# Archivos Modificados
- auth.service.js
- auth.controller.js
- auth.middlewares.js
- index.js
- auto_push.sh
- auto_push.bat

## Lo que se realizo
Se modificación y corrigieron los archivos mencionados, agregando la lógica para que el Login reconozca los roles dependiendo del prefijo de la matricula: Alumno(A),  Profesor(P), Coordinador(C), este ultimo es aun opcional. 

Se configuró los scripts de auto push para subir los cambios a GitHub sin la necesidad de tocar lineas de código. 

> Aun están en revisión varios archivos, debido a que aun no se configura el Firebase para la autenticación, una vez tengamos la configuración no habra problema.

---
# Variables de la BD

> - `name` _(string)_: Nombre completo del usuario (ej: `"Juan Pérez"`).
> - `email` _(string)_: Correo institucional en minúsculas (ej: `"juan@escuela.edu"`).
> - `matricula` _(string)_: Matrícula en mayúsculas (ej: `"A2024001"` o `"P9876543"`).
> - `role` _(string)_: `"Alumno"` o `"Profesor"` _(respetando mayúsculas/minúsculas)_.
> - `isActivated` _(boolean)_: `false` si es alumno nuevo que requiere activar cuenta, o `true` si ya está activo.
> - `createdAt` _(timestamp)_: Fecha de creación.