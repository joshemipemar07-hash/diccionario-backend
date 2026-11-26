const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        passwordHash: {
            type: String,
            required: true,
            select: false
        },
        role: {
            type: String,
            enum: ['cliente', 'administrador'],
            default: 'cliente'
        }
    },
    { timestamps: true }
);

// Revisa si un usuario guardado en la BD tiene datos sanos
// (por si insertan algo inválido en MongoDB)
userSchema.statics.esUsuarioValido = function (doc) {
    if (!doc) return false;
    const nombreOk = typeof doc.name === 'string' && doc.name.trim().length >= 2;
    const correoOk = typeof doc.email === 'string' && doc.email.includes('@');
    const rolOk = doc.role === 'cliente' || doc.role === 'administrador';
    return nombreOk && correoOk && rolOk;
};

module.exports = mongoose.model('User', userSchema);