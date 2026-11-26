// config/db.js
const mongoose = require('mongoose');

let cachedPromise = null;

// Conecta el servidor a MongoDB usando MONGO_URI del .env o variables de entorno
async function connectDB() {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (!process.env.MONGO_URI) {
        throw new Error('Falta configurar MONGO_URI en las variables de entorno');
    }

    if (!cachedPromise) {
        cachedPromise = mongoose
            .connect(process.env.MONGO_URI)
            .then((conn) => {
                console.log('Conectado a MongoDB');
                return conn;
            })
            .catch((err) => {
                cachedPromise = null;
                console.error('Error conectando a MongoDB:', err.message);
                throw err;
            });
    }

    return cachedPromise;
}

module.exports = connectDB;