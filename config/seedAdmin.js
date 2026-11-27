// Cargamos las variables del archivo .env para poder leer correo y contraseña del administrador
require('dotenv').config();
// Importamos argon2 para encriptar la contraseña de forma segura
const argon2 = require('argon2');
// Importamos nuestra función para conectarnos a MongoDB
const connectDB = require('./db');
// Importamos el modelo User para consultar y guardar usuarios en la base de datos
const User = require('../models/User');

// Función principal que crea el primer usuario administrador si aún no existe
async function crearPrimerAdmin() {
    // Nos conectamos primero a MongoDB antes de hacer consultas o inserciones
    await connectDB();

    // Limpiamos espacios y pasamos el correo a minúsculas para evitar errores por mayúsculas o espacios
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    // Obtenemos la contraseña del administrador desde las variables de entorno
    const password = process.env.ADMIN_PASSWORD || '';

    // Revisamos que haya correo y contraseña en .env; si falta alguno, detenemos el script con error
    if (!email || !password) {
        console.log('Falta ADMIN_EMAIL o ADMIN_PASSWORD en el .env');
        process.exit(1);
    }

    // Buscamos si ya existe un usuario con ese correo para no duplicarlo
    const existe = await User.findOne({ email });
    if (existe) {
        console.log('Ese usuario ya existe:', email);
        // Cerramos el script de forma limpia porque ya está listo
        process.exit(0);
    }

    // Encriptamos la contraseña con Argon2id (nunca guardamos la contraseña en texto plano)
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    // Guardamos el primer administrador en la colección de usuarios con su rol correspondiente
    await User.create({
        name: 'Administrador',
        email,
        passwordHash,
        role: 'administrador'
    });

    // Avisamos en consola que se creó correctamente y terminamos el proceso
    console.log('Primer administrador creado:', email);
    process.exit(0);
}

// Ejecutamos la función al correr este archivo
crearPrimerAdmin();