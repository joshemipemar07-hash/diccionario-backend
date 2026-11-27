// models/Term.js
// Importamos Mongoose para definir el esquema y el modelo de los términos en MongoDB
const mongoose = require('mongoose');

// Lista de los únicos 4 lenguajes permitidos para los términos
const LENGUAJES = ['Java', 'JavaScript', 'Kotlin', 'Python'];

// Definimos la estructura que debe tener cada documento de término en la base de datos
const termSchema = new mongoose.Schema(
    {
        // Palabra, función o concepto ("async/await", "fun", "forEach")
        keyword: {
            type: String,
            required: true,
            trim: true
        },
        // Lenguaje elegido dentro de los 4 soportados
        language: {
            type: String,
            enum: LENGUAJES,
            required: true
        },
        // Qué significa el término
        definition: {
            type: String,
            required: true,
            trim: true
        },
        // Para qué se utiliza en programación
        usagePurpose: {
            type: String,
            required: true,
            trim: true
        },
        // Ejemplo de código de cómo se usa
        codeExample: {
            type: String,
            required: true,
            trim: true
        },
        // Puntaje del 1 al 5 (útil para validar rangos y alimentar Machine Learning)
        complexity: {
            type: Number,
            required: true,
            min: 1,
            max: 5
        },
        // Usuario que registró el término, relacionado con la colección User
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        }
    },
    // Agrega automáticamente las fechas de creación (createdAt) y actualización (updatedAt)
    { timestamps: true }
);

// Función estática para revisar si un término leído de MongoDB es válido y excluir datos corruptos
termSchema.statics.esTerminoValido = function (doc) {
    // Si no existe el documento, no es válido
    if (!doc) return false;
    // Revisamos que la palabra no esté vacía
    const palabraOk = typeof doc.keyword === 'string' && doc.keyword.trim().length > 0;
    // Revisamos que el lenguaje esté dentro de los 4 permitidos
    const lenguajeOk = LENGUAJES.includes(doc.language);
    // Revisamos que la definición no esté vacía
    const definicionOk = typeof doc.definition === 'string' && doc.definition.trim().length > 0;
    // Revisamos que el propósito de uso no esté vacío
    const usoOk = typeof doc.usagePurpose === 'string' && doc.usagePurpose.trim().length > 0;
    // Revisamos que el ejemplo de código no esté vacío
    const ejemploOk = typeof doc.codeExample === 'string' && doc.codeExample.trim().length > 0;
    // Revisamos que la complejidad sea un número válido entre 1 y 5
    const complejidadOk =
        typeof doc.complexity === 'number' && doc.complexity >= 1 && doc.complexity <= 5;
    // Revisamos que tenga un autor asignado
    const autorOk = Boolean(doc.createdBy);

    // Solo devuelve true si todas las validaciones anteriores se cumplen
    return (
        palabraOk &&
        lenguajeOk &&
        definicionOk &&
        usoOk &&
        ejemploOk &&
        complejidadOk &&
        autorOk
    );
};

// Exportamos el modelo 'Term' para usarlo en los controladores
module.exports = mongoose.model('Term', termSchema);