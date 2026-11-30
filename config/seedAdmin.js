//cagamos los variables del archivo .env para poder leer correo y contraseña del administrador
require('dotenv').config();
//importamos
const argon2 = require('argon2');
const connectDB = require('./db');
const User = require('../models/User');

// crea el primer usuario administrador si aún no existe
async function crearPrimerAdmin() {
    //nos conectamosa MongoDB
    await connectDB();

    //limpiamos espacios y pasamos el correo a minúsculas para evitar errores por mayúsculas o espacios
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    //obtenemos la contraseña del administrador
    const password = process.env.ADMIN_PASSWORD || '';

    //revisamos que haya correo y contraseña en .env
    if (!email || !password) {
        console.log('Falta ADMIN_EMAIL o ADMIN_PASSWORD en el .env');
        process.exit(1);
    }

    //uscamos si ya existe un usuario con ese correo para no duplicarlo
    const existe = await User.findOne({ email });
    if (existe) {
        console.log('Ese usuario ya existe:', email);
        
        process.exit(0);
    }

    //hencriptamos la contraseña con Argon2id
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    // guardamos el primer administrador en la colección de usuarios
    await User.create({
        name: 'Administrador',
        email,
        passwordHash,
        role: 'administrador'
    });

    //Avisamos
    console.log('Primer administrador creado:', email);
    process.exit(0);
}

// Ejecutamos
crearPrimerAdmin();