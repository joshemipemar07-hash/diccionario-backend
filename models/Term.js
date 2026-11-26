// models/Term.js
const mongoose = require('mongoose');

const LENGUAJES = ['Java', 'JavaScript', 'Kotlin', 'Python'];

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
        // Cliente (estudiante o profesor) que registró el término
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        }
    },
    { timestamps: true }
);

// registra en MongoDB para excluir datos inválidos
termSchema.statics.esTerminoValido = function (doc) {
    if (!doc) return false;
    const palabraOk = typeof doc.keyword === 'string' && doc.keyword.trim().length > 0;
    const lenguajeOk = LENGUAJES.includes(doc.language);
    const definicionOk = typeof doc.definition === 'string' && doc.definition.trim().length > 0;
    const usoOk = typeof doc.usagePurpose === 'string' && doc.usagePurpose.trim().length > 0;
    const ejemploOk = typeof doc.codeExample === 'string' && doc.codeExample.trim().length > 0;
    const complejidadOk =
        typeof doc.complexity === 'number' && doc.complexity >= 1 && doc.complexity <= 5;
    const autorOk = Boolean(doc.createdBy);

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

module.exports = mongoose.model('Term', termSchema);