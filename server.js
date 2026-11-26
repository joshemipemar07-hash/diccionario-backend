// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const termRoutes = require('./routes/termRoutes');

const app = express();

// Middlewares globales para leer JSON y permitir peticiones externas
app.use(cors());
app.use(express.json());

// Asegura conexión a MongoDB en cada petición (útil en entornos serverless como Vercel)
app.use(async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        res.status(500).json({ message: 'Error de conexión a la base de datos', error: err.message });
    }
});

// Ruta para comprobar que el servidor está vivo
app.get('/', (req, res) => {
    res.json({ message: 'API Diccionario de Programación funcionando correctamente' });
});

// Rutas de la app
app.use('/api/auth', authRoutes);
app.use('/api/terms', termRoutes);

// Puerto dinámico para entornos en la nube (o 3000 en local)
const PORT = process.env.PORT || 3000;

if (!process.env.VERCEL) {
    connectDB().then(() => {
        app.listen(PORT, () => {
            console.log(`Servidor corriendo en http://localhost:${PORT}`);
        });
    });
}

module.exports = app;