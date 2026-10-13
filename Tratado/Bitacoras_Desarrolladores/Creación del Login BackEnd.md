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