// index.js - Puno de entrada del servidor Selerium Backend

//1. Cargar variables de entorno desde el archivo .env al inicio del todo
require('dotenv').config();

//2. Importar dependencias necesarias
const express = require('express');
const cors = require('cors');

//3. Importar las rutas modularias
const authRutes = require('./src/routes/auth.routes');
const tareasRoutes = require('./src/routes/tareas.routes');

//4. Crear la instancia de la aplicación Express
const app = express();

// =========================================================================
// MIDDLEWARES GLOBALES
// =========================================================================
// cors() permite que clientes externos (como tu index.html o una app web)
// puedan hacer peticiones HTTP a esta API sin ser bloqueados por el navegador
app.use(cors());

// express.json() permite que Express entienda y procese JSON en 'req.body'
app.use(express.json());

// =========================================================================
// RUTAS
// =========================================================================
// Ruta raíz de prueba para verificar rápidamente en el navegador si el servidor está vivo
app.get('/', (req, res) => {
    res.json({ message: 'API de Selerium en línea y funcionando correctamente' });
});

// conectamos todas las rutass que comiencen con /api/auth
app.use('/api/auth', authRutes);

// conectamos las rutas de tareas
app.use('/api/tareas', tareasRoutes);

// =========================================================================
// LEVANTAR EL SERVIDOR
// =========================================================================
// Tomamos el puerto desde las variables de entorno (.env) o usamos 3000 por defecto
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(` Servidor de Selerium corriendo exitosamente en http://localhost:${PORT}`);
});