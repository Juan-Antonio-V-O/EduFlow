Relaciones: [[@BK2_Antonio]], [[Backlog]].

# Modelo de Datos NoSQL
- **Colección `users`:** Documentos con id de usuario, rol (`alumno`, `profesor`, `admin`), nombre y correo.
    
- **Colección `courses`:** Documentos con datos de la materia y subcolecciones o arreglos de `enrolledStudents`.
    
- **Colección `tasks`:** Tareas creadas por profesores vinculadas a un `courseId`.
    
- **Colección `deliveries`:** Entregas de los alumnos vinculadas a un `taskId` y `studentId`.

*Definir el esquema del JSON para cada documento de Firestore para guardar la información con la misma estructura.*

---------
