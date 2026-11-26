require('dotenv').config();
const argon2 = require('argon2');
const connectDB = require('./db');
const User = require('../models/User');

async function crearPrimerAdmin() {
    await connectDB();

    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';

    // Revisamos que haya correo y contraseña en .env
    if (!email || !password) {
        console.log('Falta ADMIN_EMAIL o ADMIN_PASSWORD en el .env');
        process.exit(1);
    }

    // Si ya existe el usuario, no lo duplicamos
    const existe = await User.findOne({ email });
    if (existe) {
        console.log('Ese usuario ya existe:', email);
        process.exit(0);
    }

    // Encriptamos la contraseña con Argon2id (requisito del proyecto)
    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    // Gu primer administrador
    await User.create({
        name: 'Administrador',
        email,
        passwordHash,
        role: 'administrador'
    });

    console.log('Primer administrador creado:', email);
    process.exit(0);
}

crearPrimerAdmin();