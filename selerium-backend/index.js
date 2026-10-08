const express = require('express');
const authRoutes = require('./src/routes/auth.routes');

const app = express();
app.use(express.json()); //Permite recibir JSON en el req.body

app.use('/api/auth', authRoutes);

app.listen(3000, () => console.log('Servidor corriendo en puerto 3000'));