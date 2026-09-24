Relaciones: [[@UXUI_Belen]], [[@FT2_Angel]], [[@FT1_Carmen]], [[@BK1_Miguel]], [[@BK2_Antonio]], [[Wireframes_y_Flujos]].

---
- **INICIO**
    
- El usuario ingresa a la plataforma y envía credenciales en el **Login** (Correo y Contraseña).
    
- El sistema valida las credenciales contra la Base de Datos:
    
    - **Si son incorrectas:** Muestra mensaje de error y regresa al paso 2.
        
    - **Si son correctas:** Genera el token de sesión (JWT), identifica el **Rol del Usuario** (`Alumno`, `Profesor`, `Coordinador`) y permite el acceso.
        
- **Evaluación de Rol:**
    
    - **Si es ALUMNO:**
        
        - Carga el _Dashboard de Alumno_.
            
        - Consulta y despliega la **Lista de Tareas Pendientes** y el **Calendario de Entregas**.
            
        - Permite seleccionar una tarea, adjuntar un archivo (`.pdf` / `.zip`) y registrar la entrega.
            
    - **Si es PROFESOR:**
        
        - Carga el _Dashboard de Profesor_.
            
        - Consulta y despliega el **Horario de Clases del Día** y las **Entregas Pendientes por Calificar**.
            
        - Permite publicar nuevas tareas o ingresar calificaciones y retroalimentación.
            
    - **Si es COORDINADOR:**
        
        - Carga el _Dashboard de Coordinador_.
            
        - Consulta y despliega el **Resumen Institucional** (Horarios globales, lista de profesores y asignaciones de cursos).
            
- El usuario realiza sus operaciones dentro de la plataforma.
    
- El usuario selecciona **Cerrar Sesión** $\rightarrow$ Se destruye el token de sesión y regresa al **Login**.
    
- **FIN**

