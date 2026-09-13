Relaciones: [[Sprint_01.md]], [[01_Visión_y_Alcance.md]], [[Especificacion_API_REST.md]], [[Arquitectura_BE.md]]

# 📋 Product Backlog - EduFlow

## 🎯 Criterios de Priorización
- **P0 (Crítico):** Indispensable para que el sistema funcione (autenticación, entrega de archivos).
- **P1 (Alto):** Funcionalidad principal del negocio (calificaciones, vistas de profesor/alumno).
- **P2 (Medio):** Mejoras de UX/UI y notificaciones.
- **P3 (Bajo):** Funcionalidades secundarias o futuras (reportes avanzados, modo oscuro).

---

## 📌 Epics & Historias de Usuario

### 1. Módulo de Autenticación y Usuarios
- [ ] **[P0]** [[Autenticacion_y_Roles]]: Registro e inicio de sesión para Alumnos y Profesores.
- [ ] **[P0]** Configuración de JWT para proteger endpoints de la API REST ([[00_EduFlow_Index/03_BackEnd/Especificacion_API_REST.md|Especificacion_API_REST.md]]).
- [ ] **[P1]** Vista de perfil de usuario ([[Componentes_y_Vistas.md]]).

### 2. Módulo de Tareas y Entregas (Core)
- [ ] **[P0]** El profesor puede crear una tarea con fecha límite y descripción.
- [ ] **[P0]** El alumno puede subir un archivo de entrega (PDF/Zip) ([[Estrategia_Almacenamiento]]).
- [ ] **[P1]** El profesor puede asignar una calificación y retroalimentación a una entrega.
- [ ] **[P2]** Estado de entrega en tiempo real (Entregado, A tiempo, Con retraso).

### 3. Dashboard e Interfaz de Usuario
- [ ] **[P1]** Implementar componentes del Frontend basados en la [[Guía_de_Estilos_y_Tokens.md]].
- [ ] **[P1]** Pantalla principal de Alumno con lista de tareas pendientes ([[Wireframes_y_Flujos.md]]).

---

## 🔄 Flujo hacia los Sprints
> Las tareas de este Backlog que son elegidas para ejecutarse inmediatamente se mueven o se vinculan en `[[Sprint_01]]`.