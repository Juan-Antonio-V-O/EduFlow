Relaciones: [[@UXUI_Belen]], [[@FT2_Angel]], [[@FT1_Carmen]], [[@BK1_Miguel]], [[@BK2_Antonio]], [[Wireframes_y_Flujos]].

---
- **INICIO**
    
1. El usuario ingresa a la plataforma y envía credenciales en el **Login** (Correo y Contraseña).
    
2. El sistema valida las credenciales contra la Base de Datos:
    
    1. **Si son incorrectas:** Muestra mensaje de error y regresa al paso 2.
        
    2. **Si son correctas:** Genera el token de sesión (JWT), identifica el **Rol del Usuario** (`Alumno`, `Profesor`, `Coordinador`) y permite el acceso.
        
3. **Evaluación de Rol:**
    
    1. **Si es ALUMNO:**
        
        1. Carga el _Dashboard de Alumno_.
            
        2. Consulta y despliega la **Lista de Tareas Pendientes** y el **Calendario de Entregas**.
            
        3. Permite seleccionar una tarea, adjuntar un archivo (`.pdf` / `.zip`) y registrar la entrega.
            
    2. **Si es PROFESOR:**
        
        1. Carga el _Dashboard de Profesor_.
            
        2. Consulta y despliega el **Horario de Clases del Día** y las **Entregas Pendientes por Calificar**.
            
        3. Permite publicar nuevas tareas o ingresar calificaciones y retroalimentación.
            
    3. **Si es COORDINADOR:**
        
        1. Carga el _Dashboard de Coordinador_.
            
        2. Consulta y despliega el **Resumen Institucional** (Horarios globales, lista de profesores y asignaciones de cursos).
            
4. El usuario realiza sus operaciones dentro de la plataforma.
    
5. El usuario selecciona **Cerrar Sesión** $\rightarrow$ Se destruye el token de sesión y regresa al **Login**.
    
- **FIN**

