# ⚙️ EduFlow — Arquitectura Backend

#backend #arquitectura #nodejs #express #postgresql #cleanarchitecture


---
Relaciones: [[Especificacion_API_REST.md]], [[01_Visión_y_Alcance.md]]

## 🛠️ Stack Tecnológico
- **Entorno de Ejecución:** Node.js (v20+ LTS) o Bun
- **Lenguaje:** TypeScript
- **Framework Web:** Express.js (o Fastify para alto rendimiento)
- **Base de Datos:** PostgreSQL
- **ORM / Query Builder:** Prisma ORM (o TypeORM / Knex)
- **Autenticación:** JSON Web Tokens (JWT) + Bcrypt para hashing
- **Almacenamiento de Archivos:** AWS S3 / Cloudinary (o almacenamiento local articulado vía Multer)
- **Validación de Datos:** Zod

---

## 🏗️ Patrón Arquitectónico: Capas (Controller-Service-Repository)

El flujo de datos en el servidor sigue un camino estrictamente unidireccional:

```text
[ Cliente / Frontend ]
         │ (HTTP Request)
         ▼
[ 1. Router & Middlewares ] ─── (Validación Zod, Auth JWT, Cors)
         │
         ▼
[ 2. Controllers ]          ─── (Recibe req, invoca servicio, responde res HTTP)
         │
         ▼
[ 3. Services ]             ─── (Lógica de Negocio pura, cálculos, reglas)
         │
         ▼
[ 4. Repositories / ORM ]   ─── (Consultas a la Base de Datos PostgreSQL / S3)
         │
         ▼
[ Base de Datos PostgreSQL ]

src/
├── 📁 config/             # Configuración global (env variables, DB connection, S3 setup)
│   ├── env.ts             # Validación de variables de entorno con Zod
│   ├── db.ts              # Cliente de Prisma / PostgreSQL
│   └── storage.ts         # Cliente de S3 / Cloudinary
├── 📁 controllers/        # Controladores HTTP (Manejan req y res)
│   ├── auth.controller.ts
│   ├── course.controller.ts
│   ├── assignment.controller.ts
│   └── submission.controller.ts
├── 📁 middlewares/        # Middlewares reutilizables
│   ├── auth.middleware.ts # Verificación de JWT
│   ├── role.middleware.ts # Restricción de acceso por rol (STUDENT / TEACHER)
│   ├── validate.ts        # Validaciones de esquemas Zod
│   └── errorHandler.ts    # Captura global de errores uncaught
├── 📁 models/ / 📁 prisma/ # Esquema y migraciones de la Base de Datos
│   └── schema.prisma
├── 📁 repositories/       # Capa de datos (Consultas ORM)
│   ├── user.repository.ts
│   ├── assignment.repository.ts
│   └── submission.repository.ts
├── 📁 routes/             # Enrutamiento modular HTTP
│   ├── auth.routes.ts
│   ├── assignment.routes.ts
│   ├── submission.routes.ts
│   └── index.ts           # Router principal (/api/v1)
├── 📁 services/           # Lógica de Negocio pura
│   ├── auth.service.ts
│   ├── assignment.service.ts
│   ├── submission.service.ts
│   └── storage.service.ts # Manejo de subida de archivos
├── 📁 utils/              # Funciones auxiliares (JWT sign/verify, password hasher)
│   ├── jwt.ts
│   └── password.ts
├── 📁 dtos/ / 📁 schemas/ # Esquemas de validación Zod e Interfaces TypeScript
│   ├── auth.dto.ts
│   └── submission.dto.ts
├── app.ts                 # Configuración del servidor Express
└── server.ts              # Punto de entrada / Inicio del servidor HTTP