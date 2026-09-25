Relaciones: [[Algoritmo General (Selerium)]], [[Pseudocódigo General (Selerium)]].

---
flowchart TD

    A([Inicio: Pantalla Login]) --> B[Ingresar Usuario y Contraseña]
    B --> C{¿Campos completos?}
    C -- No --> D[Mostrar 'Campos requeridos'] --> B
    C -- Sí --> E{¿Credenciales válidas?}
    E -- No --> F[Mostrar 'Credenciales incorrectas'] --> B
    E -- Sí --> G[Obtener Rol del Usuario]
    
    G --> H{Evaluar Rol}
    
    H -- Alumno --> I[Cargar Tareas Pendientes y Calendario]
    I --> J[Redirigir a Dashboard Alumno]
    
    H -- Profesor --> K[Cargar Horarios y Pendientes por Calificar]
    K --> L[Redirigir a Dashboard Profesor]
    
    H -- Coordinador --> M[Cargar Panel de Control General]
    M --> N[Redirigir a Dashboard Coordinador]
    
    H -- Desconocido --> O[Mostrar Error de Permisos]
    
    J --> P([Fin: Usuario Autenticado])
    L --> P
    N --> P
    O --> P

