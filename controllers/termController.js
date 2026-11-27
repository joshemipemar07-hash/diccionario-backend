// controllers/termController.js
// Importamos mongoose para validar IDs y manejar transacciones en la base de datos
const mongoose = require('mongoose');
// Importamos el modelo Term para consultar o guardar términos en MongoDB
const Term = require('../models/Term');
// Importamos el modelo User para validar usuarios o armar estadísticas
const User = require('../models/User');

// Lista cerrada de lenguajes permitidos en el diccionario
const LENGUAJES_PERMITIDOS = ['Java', 'JavaScript', 'Kotlin', 'Python'];

// Función de Machine Learning:
// Usa los datos capturados en la BD (longitud del código, complejidad y lenguaje)
// para clasificar el nivel del término y calcular un puntaje estimado.
function clasificarConModeloML(termino, datasetValido) {
    // Filtramos los términos válidos que pertenecen al mismo lenguaje que el término actual
    const mismosDelLenguaje = datasetValido.filter((t) => t.language === termino.language);
    // Calculamos el promedio de complejidad de ese lenguaje; si no hay datos previos, usamos 2.5
    const promedioLenguaje =
        mismosDelLenguaje.length > 0
            ? mismosDelLenguaje.reduce((acc, t) => acc + t.complexity, 0) / mismosDelLenguaje.length
            : 2.5;

    // Medimos qué tan largo es el ejemplo de código (con un tope máximo de 2 para no disparar el cálculo)
    const factorCodigo = Math.min(termino.codeExample.length / 80, 2);
    // Combinamos la complejidad del término, el promedio del lenguaje y el factor del código en un índice
    const indice = termino.complexity * 0.6 + promedioLenguaje * 0.25 + factorCodigo * 0.4;

    // Clasificamos el resultado en Basico, Intermedio o Avanzado según el puntaje obtenido
    let nivelPredicho = 'Basico';
    if (indice >= 3.4) {
        nivelPredicho = 'Avanzado';
    } else if (indice >= 2.2) {
        nivelPredicho = 'Intermedio';
    }

    // Regresamos la predicción junto con el detalle de las variables y muestras usadas
    return {
        nivelPredicho,
        indiceCalculado: Number(indice.toFixed(2)),
        variablesUsadas: ['complexity', 'codeExample.length', 'promedioComplejidadPorLenguaje'],
        totalMuestrasEntrenamiento: datasetValido.length
    };
}

// CREAR TÉRMINO (con transacción de MongoDB)
async function crearTermino(req, res) {
    // Iniciamos una sesión y una transacción para que el guardado sea todo o nada
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
        // Limpiamos los textos enviados y convertimos complexity a número
        const keyword = (req.body.keyword || '').trim();
        const language = (req.body.language || '').trim();
        const definition = (req.body.definition || '').trim();
        const usagePurpose = (req.body.usagePurpose || '').trim();
        const codeExample = (req.body.codeExample || '').trim();
        const complexity = Number(req.body.complexity);

        // Validación de entrada en el backend: si falta algún texto, cancelamos la transacción y avisamos
        if (!keyword || !definition || !usagePurpose || !codeExample) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({ message: 'Todos los campos de texto son obligatorios' });
        }
        // Revisamos que el lenguaje esté dentro de los 4 permitidos
        if (!LENGUAJES_PERMITIDOS.includes(language)) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({ message: 'Lenguaje no válido. Usa Java, JavaScript, Kotlin o Python' });
        }
        // Revisamos que la complejidad sea un número válido entre 1 y 5
        if (Number.isNaN(complexity) || complexity < 1 || complexity > 5) {
            await session.abortTransaction();
            session.endSession();
            return res.status(400).json({ message: 'La complejidad debe ser un número entre 1 y 5' });
        }

        // Guardamos el nuevo término dentro de la transacción asignándolo al usuario que inició sesión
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

        // Confirmamos definitivamente los cambios en MongoDB y cerramos la sesión
        await session.commitTransaction();
        session.endSession();

        // Devolvemos respuesta 201 indicando que el término se guardó bien
        return res.status(201).json({
            message: 'Término registrado correctamente con transacción',
            term: nuevoTermino
        });
    } catch (err) {
        // Si hubo algún error al guardar, revertimos la transacción para no dejar datos a medias
        await session.abortTransaction();
        session.endSession();
        return res.status(500).json({ message: 'Error al registrar término', error: err.message });
    }
}

// BUSCAR / LISTAR TÉRMINOS DEL DICCIONARIO
async function buscarTerminos(req, res) {
    try {
        // Leemos los parámetros opcionales de búsqueda (?q=... y ?language=...)
        const { q, language } = req.query;
        const filtro = {};

        // Si se mandó un lenguaje válido, filtramos por ese lenguaje
        if (language && LENGUAJES_PERMITIDOS.includes(language)) {
            filtro.language = language;
        }

        // Si se mandó texto en "q", buscamos coincidencias en keyword o definition sin importar mayúsculas
        if (q && q.trim().length > 0) {
            filtro.$or = [
                { keyword: { $regex: q.trim(), $options: 'i' } },
                { definition: { $regex: q.trim(), $options: 'i' } }
            ];
        }

        // Consultamos los términos y traemos datos básicos del usuario creador
        const terminosRaw = await Term.find(filtro).populate('createdBy', 'name email role');

        // Requisito: validar registros leídos de la BD y excluir los que estén inválidos o corruptos
        const terminosValidos = terminosRaw.filter(
            (t) => Term.esTerminoValido(t) && User.esUsuarioValido(t.createdBy)
        );

        // Regresamos únicamente los términos válidos encontrados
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
        // Buscamos solo los términos creados por el usuario autenticado y filtramos los válidos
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
        // Tomamos el id de la URL y verificamos que tenga formato válido de ObjectId de MongoDB
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ message: 'ID de término no válido' });
        }

        // Buscamos el término por su id; si no existe, regresamos 404
        const termino = await Term.findById(id);
        if (!termino) {
            return res.status(404).json({ message: 'Término no encontrado' });
        }

        // Si el registro guardado en la base de datos es inválido, devolvemos error controlado 422
        if (!Term.esTerminoValido(termino)) {
            return res.status(422).json({ message: 'El registro almacenado contiene datos inválidos' });
        }

        // Verificamos que el usuario sea el dueño del registro o un administrador
        const esDueno = termino.createdBy.toString() === req.user.id.toString();
        const esAdmin = req.user.role === 'administrador';
        if (!esDueno && !esAdmin) {
            return res.status(403).json({ message: 'No tienes permiso para acceder a este registro' });
        }

        // Si todo está en orden, devolvemos el término
        return res.status(200).json({ term: termino });
    } catch (err) {
        return res.status(500).json({ message: 'Error al consultar término', error: err.message });
    }
}

// Función auxiliar para limpiar texto de la IA y convertirlo en objeto JSON seguro
function extraerJsonSeguro(texto) {
    if (!texto || typeof texto !== 'string') return null;
    // Quitamos etiquetas ```json o ``` si la IA las incluyó por error
    const limpio = texto
        .replace(/```json\s*/gi, '')
        .replace(/```\s*/g, '')
        .trim();

    try {
        return JSON.parse(limpio);
    } catch {
        // Si hay texto extra antes o después, recortamos desde la primera '{' hasta la última '}'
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
        // Limpiamos la palabra a buscar y definimos el lenguaje objetivo (por defecto Kotlin)
        const queryLimpia = (req.body.query || '').trim();
        const langSolicitado = (req.body.language || '').trim();
        const targetLang = LENGUAJES_PERMITIDOS.includes(langSolicitado) ? langSolicitado : 'Kotlin';

        // Pedimos al menos 2 caracteres para hacer la consulta a la IA
        if (queryLimpia.length < 2) {
            return res.status(400).json({ message: 'Escribe al menos 2 caracteres para consultar con IA' });
        }

        // Verificamos que exista la API key de Groq configurada en el entorno
        const apiKey = (process.env.GROQ_API_KEY || '').trim();
        if (!apiKey) {
            return res.status(500).json({ message: 'Falta configurar GROQ_API_KEY en el archivo .env' });
        }

        // Preparamos las instrucciones para que la IA devuelva una ficha estructurada en JSON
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

        // Intentamos llamar a la API de Groq (con reintento si llega a responder 503)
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

            // Salimos del bucle si la respuesta fue correcta, no es error 503 o ya agotamos los intentos
            if (response.ok || response.status !== 503 || intento === maxIntentos) {
                break;
            }
            // Esperamos medio segundo antes de reintentar
            await new Promise((resolve) => setTimeout(resolve, 500));
        }

        // Manejamos errores de cuota (429) o fallos generales de la API de Groq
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

        // Extraemos el contenido de texto devuelto por el modelo
        const rawText = data?.choices?.[0]?.message?.content;
        if (!rawText) {
            console.error('Data Groq sin texto:', JSON.stringify(data, null, 2));
            return res.status(502).json({ message: 'La IA no devolvió respuesta' });
        }

        // Convertimos la respuesta a JSON y normalizamos la complejidad entre 1 y 5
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

        // Verificamos que la ficha generada tenga todos los campos esenciales completos
        if (!suggestion.definition || !suggestion.usagePurpose || !suggestion.codeExample) {
            return res.status(502).json({ message: 'La IA devolvió una ficha incompleta' });
        }

        // Enviamos la sugerencia lista para mostrarse en la app móvil
        return res.status(200).json({ suggestion });
    } catch (err) {
        console.error('Error en generarVistaPreviaIA:', err?.message, err?.cause || err);
        return res.status(500).json({ message: 'Error al generar sugerencia con IA', error: err.message });
    }
}

// MACHINE LEARNING
async function analizarConML(req, res) {
    try {
        // Obtenemos todos los términos y filtramos solo los válidos para entrenar/evaluar el modelo
        const todosRaw = await Term.find();
        const datasetValido = todosRaw.filter((t) => Term.esTerminoValido(t));

        // Filtramos los términos válidos que pertenecen al usuario que hace la consulta
        const misTerminos = datasetValido.filter(
            (t) => t.createdBy.toString() === req.user.id.toString()
        );

        // Si el usuario todavía no tiene términos propios, devolvemos algunas sugerencias generales
        if (misTerminos.length === 0) {
            return res.status(200).json({
                message: 'Aún no tienes términos registrados para analizar',
                resultados: [],
                recomendaciones: datasetValido.slice(0, 3)
            });
        }

        // Aplicamos la clasificación de Machine Learning a cada término del usuario
        const resultados = misTerminos.map((t) => ({
            id: t._id,
            keyword: t.keyword,
            language: t.language,
            complexity: t.complexity,
            prediccionML: clasificarConModeloML(t, datasetValido)
        }));

        // Buscamos términos de otros usuarios en los mismos lenguajes que practica el usuario como recomendación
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
        // Consultamos usuarios y términos y filtramos únicamente los registros válidos
        const usuariosRaw = await User.find();
        const usuariosValidos = usuariosRaw.filter((u) => User.esUsuarioValido(u));

        const terminosRaw = await Term.find();
        const terminosValidos = terminosRaw.filter((t) => Term.esTerminoValido(t));

        // Contamos cuántos términos válidos hay por cada lenguaje (para la gráfica)
        const porLenguaje = LENGUAJES_PERMITIDOS.map((lang) => ({
            language: lang,
            count: terminosValidos.filter((t) => t.language === lang).length
        }));

        // Calculamos cuántos términos válidos registró cada cliente (para la tabla)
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

        // Regresamos los totales y los datos listos para la tabla y la gráfica del admin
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

// Exportamos todas las funciones para usarlas en las rutas de términos
module.exports = {
    crearTermino,
    buscarTerminos,
    obtenerMisTerminos,
    obtenerTerminoPorId,
    generarVistaPreviaIA,
    analizarConML,
    obtenerEstadisticasAdmin
};