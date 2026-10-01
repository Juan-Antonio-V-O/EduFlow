mkdir# ⚙️ EduFlow — Arquitectura Backend

#backend #arquitectura #nodejs #express #postgresql #cleanarchitecture


---
Relaciones: [[Especificacion_API_REST]], [[01_Visión_y_Alcance]]

## 🛠️ Stack Tecnológico
- **Entorno de Ejecución:** Node.js (v20+ LTS) o Bun
- **Lenguaje:** Java
- **Framework Web:** Express.js (o Fastify para alto rendimiento)
- **Base de Datos:** Firebase NoSQL
- **ORM / Query Builder:** Prisma ORM (o TypeORM / Knex)
- **Autenticación:** JSON Web Tokens (JWT) + Bcrypt para hashing
- **Almacenamiento de Archivos:** Cloudflare
- **Validación de Datos:** Zod

---

## Arquitectura del Proyecto Backend (Estructura de Carpetas)

```ini
eduflow-backend/
├── src/
│   ├── config/             
│   │   ├── firebase.js              <-- [NUEVO] Inicialización de Firebase Admin
│   │   └── serviceAccountKey.json   <-- [NUEVO] Llaves secretas descargadas de Firebase
│   ├── controllers/        
│   │   └── auth.controller.js
│   ├── services/           
│   │   └── auth.service.js          <-- Lógica conectada a Firestore / Firebase Auth
│   ├── routes/             
│   │   └── auth.routes.js
│   ├── middlewares/        
│   │   └── auth.middleware.js       <-- [NUEVO] Middleware que valida el idToken de Firebase
│   └── models/                      <-- (Opcional en NoSQL/Firestore) O esquemas en JSON
├── .env                    
├── index.js                
└── package.json
```
