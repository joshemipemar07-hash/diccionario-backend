//Importamos 
const mongoose = require('mongoose');
const LENGUAJES = ['Java', 'JavaScript', 'Kotlin', 'Python'];
//Definimos la estructura
const termSchema = new mongoose.Schema(
    {
        //palabra, función o concepto ("async/await", "fun", "forEach")
        keyword: {
            type: String,
            required: true,
            trim: true
        },
        //lenguaje elegido dentro de los 4 soportados
        language: {
            type: String,
            enum: LENGUAJES,
            required: true
        },
        //qué significa el término
        definition: {
            type: String,
            required: true,
            trim: true
        },
        //para qué se utiliza en programación
        usagePurpose: {
            type: String,
            required: true,
            trim: true
        },
        //ejemplo de código de cómo se usa
        codeExample: {
            type: String,
            required: true,
            trim: true
        },
        //puntaje del 1 al 5 (útil para validar rangos y alimentar Machine Learning)
        complexity: {
            type: Number,
            required: true,
            min: 1,
            max: 5
        },
        //usuario que registró el término
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        }
    },
    //agrega automáticamente las fechas de creación (createdAt) y actualización (updatedAt)
    { timestamps: true }
);

//función estática para revisar si un término leído de MongoDB es válido y excluir datos corruptos
termSchema.statics.esTerminoValido = function (doc) {
    //si no existe el documento, no es válido
    if (!doc) return false;
    //revisamos que la palabra no esté vacía
    const palabraOk = typeof doc.keyword === 'string' && doc.keyword.trim().length > 0;
    //revisamos que el lenguaje esté dentro de los 4 permitidos
    const lenguajeOk = LENGUAJES.includes(doc.language);
    //revisamos que la definición no esté vacía
    const definicionOk = typeof doc.definition === 'string' && doc.definition.trim().length > 0;
    //revisamos que el propósito de uso no esté vacío
    const usoOk = typeof doc.usagePurpose === 'string' && doc.usagePurpose.trim().length > 0;
    //revisamos que el ejemplo de código no esté vacío
    const ejemploOk = typeof doc.codeExample === 'string' && doc.codeExample.trim().length > 0;
    //revisamos que la complejidad sea un número válido entre 1 y 5
    const complejidadOk =
        typeof doc.complexity === 'number' && doc.complexity >= 1 && doc.complexity <= 5;
    //revisamos que tenga un autor asignado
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