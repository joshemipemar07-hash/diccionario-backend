// Importamos Mongoose, que es la librería que nos ayuda a conectar y manejar MongoDB desde Node.js
const mongoose = require('mongoose');

// Guardamos aquí la promesa de conexión para reutilizarla y no conectarnos mil veces seguidas
let cachedPromise = null;

// Función principal que conecta el servidor a MongoDB usando MONGO_URI del .env o variables de entorno
async function connectDB() {
    // Si el estado de la conexión ya es 1 (conectado), regresamos esa misma conexión sin volver a conectar
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    // Revisamos que exista la variable MONGO_URI; si no está configurada, detenemos y avisamos con un error
    if (!process.env.MONGO_URI) {
        throw new Error('Falta configurar MONGO_URI en las variables de entorno');
    }

    // Si todavía no hay una conexión en proceso o guardada, creamos una nueva y la guardamos en cachedPromise
    if (!cachedPromise) {
        cachedPromise = mongoose
            .connect(process.env.MONGO_URI)
            .then((conn) => {
                // Si se conecta bien, mostramos este mensaje en consola y devolvemos la conexión
                console.log('Conectado a MongoDB');
                return conn;
            })
            .catch((err) => {
                // Si falla la conexión, limpiamos cachedPromise para poder intentarlo de nuevo después
                cachedPromise = null;
                console.error('Error conectando a MongoDB:', err.message);
                // Lanzamos el error para que quien llamó a connectDB sepa que algo falló
                throw err;
            });
    }

    // Devolvemos la conexión (ya sea la que acaba de terminar o la que ya estaba en proceso)
    return cachedPromise;
}

// Exportamos la función connectDB para poder usarla en otros archivos como server.js
module.exports = connectDB;