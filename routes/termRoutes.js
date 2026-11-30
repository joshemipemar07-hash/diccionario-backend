//Importamos 
const express = require('express');
const router = express.Router();
const {
    crearTermino,
    buscarTerminos,
    obtenerMisTerminos,
    obtenerTerminoPorId,
    generarVistaPreviaIA,
    analizarConML,
    obtenerEstadisticasAdmin
} = require('../controllers/termController');
const { verificarSesion, soloAdministrador } = require('../middlewares/authMiddleware');

//Rutas para usuarios autenticados:
//busca o lista términos filtrados por palabra o lenguaje
router.get('/', verificarSesion, buscarTerminos);
//obtiene únicamente los términos creados por el usuario que inició sesión
router.get('/mine', verificarSesion, obtenerMisTerminos);
//ejecuta el análisis de Machine Learning sobre los términos del usuario
router.get('/ml/analyze', verificarSesion, analizarConML);
//genera una vista previa de un término usando la IA de Groq
router.post('/ai-preview', verificarSesion, generarVistaPreviaIA);
//guarda un nuevo término en la base de datos 
router.post('/', verificarSesion, crearTermino);

// Ruta protegida para el panel de estadísticas: 
router.get('/admin/stats', verificarSesion, soloAdministrador, obtenerEstadisticasAdmin);
router.get('/:id', verificarSesion, obtenerTerminoPorId);

// Exportamos el router para conectarlo en el servidor principal
module.exports = router;