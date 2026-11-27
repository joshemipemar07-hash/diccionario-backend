// Importamos Mongoose para definir el esquema y el modelo de usuarios en MongoDB
const mongoose = require('mongoose');

// Definimos los campos y reglas que debe cumplir cada documento de usuario
const userSchema = new mongoose.Schema(
    {
        // Nombre del usuario, obligatorio, sin espacios extras y de mínimo 2 caracteres
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2
        },
        // Correo del usuario, obligatorio, único en la colección, en minúsculas y sin espacios extras
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        // Contraseña ya encriptada con Argon2id; select: false evita que salga por defecto en consultas
        passwordHash: {
            type: String,
            required: true,
            select: false
        },
        // Rol del usuario: solo puede ser 'cliente' o 'administrador', y por defecto entra como 'cliente'
        role: {
            type: String,
            enum: ['cliente', 'administrador'],
            default: 'cliente'
        }
    },
    // Agrega automáticamente createdAt y updatedAt para saber cuándo se creó o modificó el usuario
    { timestamps: true }
);

// Revisa si un usuario guardado en la BD tiene datos sanos
// (por si insertan algo inválido directamente en MongoDB)
userSchema.statics.esUsuarioValido = function (doc) {
    // Si no hay documento, no es válido
    if (!doc) return false;
    // Revisamos que el nombre sea texto y tenga al menos 2 caracteres
    const nombreOk = typeof doc.name === 'string' && doc.name.trim().length >= 2;
    // Revisamos que el correo sea texto y contenga '@'
    const correoOk = typeof doc.email === 'string' && doc.email.includes('@');
    // Revisamos que el rol sea exactamente 'cliente' o 'administrador'
    const rolOk = doc.role === 'cliente' || doc.role === 'administrador';
    // Solo se considera válido si nombre, correo y rol pasan la revisión
    return nombreOk && correoOk && rolOk;
};

// Exportamos el modelo 'User' para usarlo en controladores, middlewares y scripts
module.exports = mongoose.model('User', userSchema);