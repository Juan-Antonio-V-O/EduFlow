# 💻 EduFlow — Arquitectura Frontend

#frontend #arquitectura #react #typescript

---

## 🛠️ Stack Tecnológico
- **Framework:** CSS
- **Lenguaje:** JavaScript
- **Estilos:** Tailwind CSS + Shadcn UI / Radix UI
- **Manejo de Estado Global:** Zustand (o Context API)
- **Cliente HTTP / Data Fetching:** TanStack Query (React Query) + Axios
- **Formularios y Validación:** React Hook Form + Zod

---

## 📁 Estructura del Proyecto (Árbol de Carpetas)

```text
eduflow-frontend/
├── public/                     # Archivos estáticos (imágenes, favicon, logos)
│   └── assets/
│       └── logo.svg
├── src/
│   ├── config/                 # Configuración de servicios externos
│   │   └── firebase.js         # Inicialización del SDK cliente de Firebase
│   ├── assets/                 # Estilos globales, fuentes e íconos
│   │   └── styles/
│   │       └── global.css
│   ├── components/             # Componentes de interfaz reutilizables
│   │   ├── common/             # Botones, Modales, Inputs, Navbar, Sidebar
│   │   │   ├── Button.js
│   │   │   ├── Input.js
│   │   │   └── Navbar.js
│   │   └── auth/               # Componentes exclusivos de inicio de sesión
│   │       ├── LoginForm.js
│   │       └── ChangePasswordModal.js
│   ├── views/                  # Vistas o Pantallas Principales (Páginas)
│   │   ├── LoginView.js        # Pantalla de Login
│   │   ├── FirstLoginView.js   # Pantalla de Cambio Obligatorio de Contraseña
│   │   ├── StudentDashboard.js # Vista Principal para Alumnos
│   │   └── TeacherDashboard.js # Vista Principal para Profesores
│   ├── services/               # Comunicación con Backend / Firebase (Peticiones HTTP)
│   │   ├── api.js              # Configuración base de Fetch o Axios
│   │   ├── authService.js      # Servicios de Login y Autenticación
│   │   ├── firestoreService.js # Consultas directas a colecciones NoSQL (Firestore)
│   │   └── storageService.js   # Subida de archivos (PDFs/ZIPs) a Firebase Storage
│   ├── utils/                  # Funciones auxiliares y validaciones
│   │   ├── validators.js       # Validar formato de matrícula o correo
│   │   └── formatters.js       # Formato de fechas o texto
│   ├── routes/                 # Manejo de rutas y protección por roles
│   │   └── AppRouter.js        # Definición de URLs y redirecciones
│   ├── index.js                # Punto de entrada de la aplicación
│   └── App.js                  # Componente raíz
├── .env                        # Variables de entorno públicas de Firebase
├── package.json                # Dependencias del proyecto
└── README.md                   # Documentación de instalación y uso
```
