// controllers/termController.js
const mongoose = require('mongoose');
const Term = require('../models/Term');
const User = require('../models/User');

const LENGUAJES_PERMITIDOS = ['Java', 'JavaScript', 'Kotlin', 'Python'];

// Función de Machine Learning:
// Usa los datos capturados en la BD (longitud del código, complejidad y lenguaje)
// para clasificar el nivel del término y calcular un puntaje estimado.
function clasificarConModeloML(termino, datasetValido) {
    const mismosDelLenguaje = datasetValido.filter((t) => t.language === termino.language);
    const promedioLenguaje =
        mismosDelLenguaje.length > 0
            ? mismosDelLenguaje.reduce((acc, t) => acc + t.complexity, 0) / mismosDelLenguaje.length
            : 2.5;

    const factorCodigo = Math.min(termino.codeExample.length / 80, 2);
    const indice = termino.complexity * 0.6 + promedioLenguaje * 0.25 + factorCodigo * 0.4;

    let nivelPredicho = 'Basico';
    if (indice >= 3.4) {
        nivelPredicho = 'Avanzado';
    } else if (indice >= 2.2) {
        nivelPredicho = 'Intermedio';
    }

    return {
        nivelPredicho,
        indiceCalculado: Number(indice.toFixed(2)),
        variablesUsadas: ['complexity', 'codeExample.length', 'promedioComplejidadPorLenguaje'],
        totalMuestrasEntrenamiento: datasetValido.length
    };
}

// CREAR TÉRMINO (con transacción de MongoDB)
async function crearTermino(req, res) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        const keyword = (req.body.keyword || '').trim();
        const language = (req.body.language || '').trim();
        const definition = (req.body.definition || '').trim();
        const usagePurpose = (req.body.usagePurpose || '').trim();
        const codeExample = (req.body.codeExample || '').trim();
        const complexity = Number(req.body.complexity);

        // Validación de entrada en el backend
        if (!keyword || !definition || !usagePurpose || !codeExample) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({ message: 'Todos los campos de texto son obligatorios' });
        }
        if (!LENGUAJES_PERMITIDOS.includes(language)) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({ message: 'Lenguaje no válido. Usa Java, JavaScript, Kotlin o Python' });
        }
        if (Number.isNaN(complexity) || complexity < 1 || complexity > 5) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({ message: 'La complejidad debe ser un número entre 1 y 5' });
        }

        // Guardamos el registro dentro de la transacción asociándolo al usuario autenticado
        const [nuevoTermino] = await Term.create(
            [
                {
                    keyword,
                    language,
                    definition,
                    usagePurpose,
                    codeExample,
                    complexity,
                    createdBy: req.user.id
                }
            ],
            { session }
        );

        // Confirmamos la transacción en MongoDB
        await session.commitTransaction();
        session.endSession();

        return res.status(201).json({
            message: 'Término registrado correctamente con transacción',
            term: nuevoTermino
        });
    } catch (err) {
        await session.abortTransaction();
        session.endSession();
        return res.status(500).json({ message: 'Error al registrar término', error: err.message });
    }
}

// BUSCAR / LISTAR TÉRMINOS DEL DICCIONARIO
async function buscarTerminos(req, res) {
    try {
        const { q, language } = req.query;
        const filtro = {};

        if (language && LENGUAJES_PERMITIDOS.includes(language)) {
            filtro.language = language;
        }

        if (q && q.trim().length > 0) {
            filtro.$or = [
                { keyword: { $regex: q.trim(), $options: 'i' } },
                { definition: { $regex: q.trim(), $options: 'i' } }
            ];
        }

        const terminosRaw = await Term.find(filtro).populate('createdBy', 'name email role');

        // Requisito: validar registros leídos de la BD y excluir los inválidos
        const terminosValidos = terminosRaw.filter(
            (t) => Term.esTerminoValido(t) && User.esUsuarioValido(t.createdBy)
        );

        return res.status(200).json({
            total: terminosValidos.length,
            terms: terminosValidos
        });
    } catch (err) {
        return res.status(500).json({ message: 'Error al buscar términos', error: err.message });
    }
}

// CONSULTAR MIS PROPIOS REGISTROS (cliente)
async function obtenerMisTerminos(req, res) {
    try {
        const terminosRaw = await Term.find({ createdBy: req.user.id });
        const terminosValidos = terminosRaw.filter((t) => Term.esTerminoValido(t));

        return res.status(200).json({
            total: terminosValidos.length,
            terms: terminosValidos
        });
    } catch (err) {
        return res.status(500).json({ message: 'Error al obtener tus registros', error: err.message });
    }
}

// CONSULTAR UN TÉRMINO POR ID
async function obtenerTerminoPorId(req, res) {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de término no válido' });
        }

        const termino = await Term.findById(id);
        if (!termino) {
            return res.status(404).json({ message: 'Término no encontrado' });
        }

        if (!Term.esTerminoValido(termino)) {
            return res.status(422).json({ message: 'El registro almacenado contiene datos inválidos' });
        }

        const esDueno = termino.createdBy.toString() === req.user.id.toString();
        const esAdmin = req.user.role === 'administrador';
        if (!esDueno && !esAdmin) {
            return res.status(403).json({ message: 'No tienes permiso para acceder a este registro' });
        }

        return res.status(200).json({ term: termino });
    } catch (err) {
        return res.status(500).json({ message: 'Error al consultar término', error: err.message });
    }
}

function extraerJsonSeguro(texto) {
    if (!texto || typeof texto !== 'string') return null;
    const limpio = texto
        .replace(/```json\s*/gi, '')
        .replace(/```\s*/g, '')
        .trim();

    try {
        return JSON.parse(limpio);
    } catch {
        const inicio = limpio.indexOf('{');
        const fin = limpio.lastIndexOf('}');
        if (inicio !== -1 && fin !== -1 && fin > inicio) {
            return JSON.parse(limpio.slice(inicio, fin + 1));
        }
        throw new Error('La respuesta de la IA no contenía un JSON válido');
    }
}

// VISTA PREVIA INSTANTÁNEA CON IA (Groq) AL BUSCAR
async function generarVistaPreviaIA(req, res) {
    try {
        console.log('Entró a generarVistaPreviaIA:', req.body);
        const queryLimpia = (req.body.query || '').trim();
        const langSolicitado = (req.body.language || '').trim();
        const targetLang = LENGUAJES_PERMITIDOS.includes(langSolicitado) ? langSolicitado : 'Kotlin';

        if (queryLimpia.length < 2) {
            return res.status(400).json({ message: 'Escribe al menos 2 caracteres para consultar con IA' });
        }

        const apiKey = (process.env.GROQ_API_KEY || '').trim();
        if (!apiKey) {
            return res.status(500).json({ message: 'Falta configurar GROQ_API_KEY en el archivo .env' });
        }

        const prompt = `
            Actúa como tutor de programación para estudiantes.
            Analiza la palabra, función o sentencia "${queryLimpia}" enfocada en ${targetLang} (Java, JavaScript, Kotlin o Python).
            Responde ÚNICAMENTE con un JSON válido (sin markdown ni texto extra) con esta estructura:
            {
              "keyword": "${queryLimpia}",
              "language": "${targetLang}",
              "definition": "Definición clara y breve en español",
              "usagePurpose": "Para qué se utiliza en programación",
              "codeExample": "Ejemplo corto y funcional de código",
              "complexity": 2
            }
            Regla: complexity debe ser un número entero del 1 al 5.
        `;

        let response;
        let data;
        const maxIntentos = 2;

        for (let intento = 1; intento <= maxIntentos; intento++) {
            response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
                method: 'POST',
                signal: AbortSignal.timeout(15000),
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: 'openai/gpt-oss-20b',
                    temperature: 0.2,
                    response_format: { type: 'json_object' },
                    messages: [
                        {
                            role: 'system',
                            content: 'Responde únicamente con JSON válido y sin bloques de código markdown.'
                        },
                        {
                            role: 'user',
                            content: prompt
                        }
                    ]
                })
            });

            data = await response.json();
            console.log(`Status Groq (intento ${intento}):`, response.status);

            if (response.ok || response.status !== 503 || intento === maxIntentos) {
                break;
            }
            await new Promise((resolve) => setTimeout(resolve, 500));
        }

        if (!response.ok) {
            console.error('Data Groq error:', JSON.stringify(data, null, 2));
            if (response.status === 429) {
                return res.status(429).json({
                    message: 'Límite de cuota/velocidad alcanzado en Groq. Espera unos segundos e intenta de nuevo.',
                    detalle: data?.error?.message || 'RATE_LIMIT_EXCEEDED'
                });
            }
            return res.status(502).json({
                message: 'Groq respondió con error',
                detalle: data?.error?.message || `HTTP ${response.status}`
            });
        }

        const rawText = data?.choices?.[0]?.message?.content;
        if (!rawText) {
            console.error('Data Groq sin texto:', JSON.stringify(data, null, 2));
            return res.status(502).json({ message: 'La IA no devolvió respuesta' });
        }

        const parsed = extraerJsonSeguro(rawText);
        const complejidadNum = Number(parsed.complexity);

        const suggestion = {
            keyword: String(parsed.keyword || queryLimpia).trim(),
            language: LENGUAJES_PERMITIDOS.includes(parsed.language) ? parsed.language : targetLang,
            definition: String(parsed.definition || '').trim(),
            usagePurpose: String(parsed.usagePurpose || '').trim(),
            codeExample: String(parsed.codeExample || '').trim(),
            complexity:
                Number.isInteger(complejidadNum) && complejidadNum >= 1 && complejidadNum <= 5
                    ? complejidadNum
                    : 2
        };

        if (!suggestion.definition || !suggestion.usagePurpose || !suggestion.codeExample) {
            return res.status(502).json({ message: 'La IA devolvió una ficha incompleta' });
        }

        return res.status(200).json({ suggestion });
    } catch (err) {
        console.error('Error en generarVistaPreviaIA:', err?.message, err?.cause || err);
        return res.status(500).json({ message: 'Error al generar sugerencia con IA', error: err.message });
    }
}

// MACHINE LEARNING
async function analizarConML(req, res) {
    try {
        const todosRaw = await Term.find();
        const datasetValido = todosRaw.filter((t) => Term.esTerminoValido(t));

        const misTerminos = datasetValido.filter(
            (t) => t.createdBy.toString() === req.user.id.toString()
        );

        if (misTerminos.length === 0) {
            return res.status(200).json({
                message: 'Aún no tienes términos registrados para analizar',
                resultados: [],
                recomendaciones: datasetValido.slice(0, 3)
            });
        }

        const resultados = misTerminos.map((t) => ({
            id: t._id,
            keyword: t.keyword,
            language: t.language,
            complexity: t.complexity,
            prediccionML: clasificarConModeloML(t, datasetValido)
        }));

        const lenguajesUsuario = [...new Set(misTerminos.map((t) => t.language))];
        const recomendaciones = datasetValido
            .filter(
                (t) =>
                    t.createdBy.toString() !== req.user.id.toString() &&
                    lenguajesUsuario.includes(t.language)
            )
            .slice(0, 5);

        return res.status(200).json({
            message: 'Análisis de Machine Learning ejecutado correctamente',
            resultados,
            recomendaciones
        });
    } catch (err) {
        return res.status(500).json({ message: 'Error en análisis ML', error: err.message });
    }
}

// PANEL DE ESTADÍSTICAS ADMIN
async function obtenerEstadisticasAdmin(req, res) {
    try {
        const usuariosRaw = await User.find();
        const usuariosValidos = usuariosRaw.filter((u) => User.esUsuarioValido(u));

        const terminosRaw = await Term.find();
        const terminosValidos = terminosRaw.filter((t) => Term.esTerminoValido(t));

        const porLenguaje = LENGUAJES_PERMITIDOS.map((lang) => ({
            language: lang,
            count: terminosValidos.filter((t) => t.language === lang).length
        }));

        const tablaClientes = usuariosValidos.map((u) => {
            const count = terminosValidos.filter(
                (t) => t.createdBy.toString() === u._id.toString()
            ).length;
            return {
                userId: u._id,
                name: u.name,
                email: u.email,
                role: u.role,
                registrosValidos: count
            };
        });

        return res.status(200).json({
            totalUsuariosValidos: usuariosValidos.length,
            totalTerminosValidos: terminosValidos.length,
            graficaPorLenguaje: porLenguaje,
            tablaPorCliente: tablaClientes
        });
    } catch (err) {
        return res.status(500).json({ message: 'Error al calcular estadísticas', error: err.message });
    }
}

module.exports = {
    crearTermino,
    buscarTerminos,
    obtenerMisTerminos,
    obtenerTerminoPorId,
    generarVistaPreviaIA,
    analizarConML,
    obtenerEstadisticasAdmin
};