# 💻 EduFlow — Arquitectura Frontend

#frontend #arquitectura #react #typescript

---

## 🛠️ Stack Tecnológico
- **Framework:** React + Vite (o Next.js App Router)
- **Lenguaje:** TypeScript
- **Estilos:** Tailwind CSS + Shadcn UI / Radix UI
- **Manejo de Estado Global:** Zustand (o Context API)
- **Cliente HTTP / Data Fetching:** TanStack Query (React Query) + Axios
- **Formularios y Validación:** React Hook Form + Zod

---

## 📁 Estructura del Proyecto (Árbol de Carpetas)

```text
src/
├── 📁 assets/             # Imágenes, SVGs, fuentes y recursos estáticos
├── 📁 components/         # Componentes de UI reutilizables
│   ├── 📁 ui/             # Componentes atómicos/base (Botones, Inputs, Modales, Cards)
│   ├── 📁 forms/          # Formularios específicos (LoginForm, AssignmentSubmitForm)
│   └── 📁 layout/         # Componentes estructurales (Navbar, Sidebar, Footer)
├── 📁 context/            # Proveedores de contexto global (ej. AuthContext si no se usa Zustand)
├── 📁 hooks/              # Custom Hooks reutilizables (useAuth, useAssignments, useDebounce)
├── 📁 interfaces/         # Definiciones de tipos e interfaces de TypeScript
│   ├── user.interface.ts
│   ├── assignment.interface.ts
│   └── submission.interface.ts
├── 📁 pages/              # Vistas o Pantallas principales de la aplicación
│   ├── 📁 auth/           # LoginPage.tsx, RegisterPage.tsx
│   ├── 📁 dashboard/      # StudentDashboard.tsx, TeacherDashboard.tsx
│   └── 📁 assignments/    # AssignmentDetailPage.tsx, SubmissionPage.tsx
├── 📁 router/             # Configuración de rutas (React Router DOM) y Guardias de Seguridad
│   ├── AppRouter.tsx
│   └── PrivateRoute.tsx   # Control de acceso por roles (Student / Teacher)
├── 📁 services/           # Capa de integración con la API REST (Axios instances & Endpoints)
│   ├── api.ts             # Instancia global de Axios con Interceptores
│   ├── auth.service.ts
│   └── assignments.service.ts
├── 📁 store/              # Manejo de estado global (Zustand Stores)
│   ├── useAuthStore.ts
│   └── useUIStore.ts
├── 📁 utils/              # Funciones auxiliares y helpers (formato de fechas, parseo de JWT)
├── App.tsx
└── main.tsx