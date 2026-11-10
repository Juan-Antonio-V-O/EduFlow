# 👥 Usuarios de Prueba - Selerium (EduFlow)

Este documento contiene la lista actualizada de los usuarios de prueba creados en la base de datos (**Firestore** y **Firebase Authentication**), organizados por rol, con sus credenciales de acceso, matrícula y estado de activación.

---

## 👨‍🏫 Profesores / Docentes (`teacher`)

| Nombre | Correo Institucional | Matrícula | Contraseña Inicial | Estado | UID |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Carlos Ramírez** | `profesor1@escuela.edu` | `P1001` | `Password123!` | ⏳ Pendiente activación | `4ZVPb9xlf9hT8nqznO5seA1iSsl1` |
| **Ana Gómez** | `profesor2@escuela.edu` | `P1002` | `Password123!` | ⏳ Pendiente activación | `j5V0fH7H0CVg4KmGXqwenDuBLqg2` |

---

## 🎓 Alumnos / Estudiantes (`student`)

| Nombre                        | Correo Institucional  | Matrícula  | Contraseña                        | Estado                 | UID                            |
| :---------------------------- | :-------------------- | :--------- | :-------------------------------- | :--------------------- | :----------------------------- |
| **Luis Martínez**             | `alumno1@escuela.edu` | `A2026001` | `Password123!`                    | 🟢 **Activo**          | `Tpvrszn2gXb9qmKrZgWMr1OFI2R2` |
| **María Fernanda**            | `alumno2@escuela.edu` | `A2026002` | `Password123!`                    | 🟢 **Activo**          | `CNHT4B7FgecPjWSSCgTzzvXB5fM2` |
| **Jorge Pérez**               | `alumno3@escuela.edu` | `A2026003` | `Password123!`                    | ⏳ Pendiente activación | `6srHNRY7NZVYanZtFIksVeaDgHr1` |
| **Juan Pérez**                | `alumno4@escuela.edu` | `A2026004` | `1234567!`                        | ⏳ Pendiente activación | `fyzk8GI6S0NMY8lRk1eoM2ZEGZP2` |
| **Juan Pérez (Seed inicial)** | `juan@escuela.edu`    | `A2024001` | *(Contraseña provisional previa)* | ⏳ Pendiente activación | `uid_prueba_001`               |

---

## 📌 Notas para el Equipo

1. **Inicio de Sesión:**
   - Se puede ingresar tanto con el **correo institucional** como con la **matrícula** (ej. `profesor1@escuela.edu` o `P1001`).
2. **Cuentas Activas (🟢):**
   - Ya completaron el flujo de primer inicio de sesión o activación de contraseña. Entran directamente al Dashboard respectivo.
3. **Cuentas Pendientes de Activación (⏳):**
   - Al intentar hacer login por primera vez, el backend retornará `requiresActivation: true` para solicitar el cambio de contraseña obligatorio antes de conceder acceso al campus.
