//Importamos 
const mongoose = require('mongoose');
// Definimos los campos y reglas que debe cumplir cada documento de usuario
const userSchema = new mongoose.Schema(
    {
        //nombre del usuario, obligatorio, sin espacios extras y de mínimo 2 caracteres
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2
        },
        //correo del usuario, obligatorio, único en la colección, en minúsculas y sin espacios extras
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        //contraseña ya encriptada con Argon2id; select: false evita que salga por defecto en consultas
        passwordHash: {
            type: String,
            required: true,
            select: false
        },
        //rol del usuario: solo puede ser 'cliente' o 'administrador', y por defecto entra como 'cliente'
        role: {
            type: String,
            enum: ['cliente', 'administrador'],
            default: 'cliente'
        }
    },
    //agrega createdAt y updatedAt para saber cuándo se creó o modificó el usuario
    { timestamps: true }
);

//revisa si un usuario guardado en la BD tiene datos sanos
userSchema.statics.esUsuarioValido = function (doc) {
    if (!doc) return false;
    const nombreOk = typeof doc.name === 'string' && doc.name.trim().length >= 2;
    const correoOk = typeof doc.email === 'string' && doc.email.includes('@');
    const rolOk = doc.role === 'cliente' || doc.role === 'administrador';
    return nombreOk && correoOk && rolOk;
};

module.exports = mongoose.model('User', userSchema);