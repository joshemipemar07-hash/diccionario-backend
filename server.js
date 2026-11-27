// server.js
// Cargamos las variables de entorno del archivo .env
require('dotenv').config();
// Importamos Express para crear el servidor y manejar las rutas de la API
const express = require('express');
// Importamos cors para permitir que la app móvil u otros clientes hagan peticiones al backend
const cors = require('cors');
// Importamos nuestra función para conectar a MongoDB
const connectDB = require('./config/db');

// Importamos las rutas de autenticación/usuarios y las rutas de términos
const authRoutes = require('./routes/authRoutes');
const termRoutes = require('./routes/termRoutes');

// Creamos la aplicación de Express
const app = express();

// Middlewares globales para leer JSON en las peticiones y permitir peticiones externas (CORS)
app.use(cors());
app.use(express.json());

// Asegura conexión a MongoDB en cada petición (útil en entornos serverless como Vercel)
app.use(async (req, res, next) => {
    try {
        // Esperamos a que exista conexión activa antes de atender la petición
        await connectDB();
        next();
    } catch (err) {
        // Si no se puede conectar a la base de datos, respondemos con error 500
        res.status(500).json({ message: 'Error de conexión a la base de datos', error: err.message });
    }
});

// Ruta raíz para comprobar rápido que el servidor está encendido y funcionando
app.get('/', (req, res) => {
    res.json({ message: 'API Diccionario de Programación funcionando correctamente' });
});

// Conectamos las rutas principales de la aplicación bajo sus prefijos correspondientes
app.use('/api/auth', authRoutes);
app.use('/api/terms', termRoutes);

// Definimos el puerto desde variables de entorno o usamos 3000 por defecto en local
const PORT = process.env.PORT || 3000;

// Solo levantamos app.listen cuando no estamos en Vercel (ya que Vercel maneja la función serverless)
if (!process.env.VERCEL) {
    connectDB().then(() => {
        app.listen(PORT, () => {
            console.log(`Servidor corriendo en http://localhost:${PORT}`);
        });
    });
}

// Exportamos app para que Vercel o las pruebas puedan usar el servidor
module.exports = app;