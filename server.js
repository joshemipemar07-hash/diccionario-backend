require('dotenv').config();
//Importamos
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

//rutas de autenticación/usuarios y las rutas de términos
const authRoutes = require('./routes/authRoutes');
const termRoutes = require('./routes/termRoutes');

//Creamos la aplicación de Express
const app = express();

//para leer JSON en las peticiones y permitir peticiones externas (CORS)
app.use(cors());
app.use(express.json());

//asegura conexión a MongoDB en cada petición 
app.use(async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (err) {
        res.status(500).json({ message: 'Error de conexión a la base de datos', error: err.message });
    }
});

// ruta raíz para comprobar rápido que el servidor está encendido y funcionando
app.get('/', (req, res) => {
    res.json({ message: 'API Diccionario de Programación funcionando correctamente' });
});

//conectamos las rutas 
app.use('/api/auth', authRoutes);
app.use('/api/terms', termRoutes);

//definimos el puerto 
const PORT = process.env.PORT || 3000;

//solo levantamos app.listen cuando no estamos en Vercel
if (!process.env.VERCEL) {
    connectDB().then(() => {
        app.listen(PORT, () => {
            console.log(`Servidor corriendo en http://localhost:${PORT}`);
        });
    });
}

module.exports = app;