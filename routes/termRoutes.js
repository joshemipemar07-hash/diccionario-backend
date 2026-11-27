// Importamos Express y creamos un enrutador para agrupar las rutas de términos y funciones relacionadas
const express = require('express');
const router = express.Router();
// Importamos todas las funciones del controlador de términos
const {
    crearTermino,
    buscarTerminos,
    obtenerMisTerminos,
    obtenerTerminoPorId,
    generarVistaPreviaIA,
    analizarConML,
    obtenerEstadisticasAdmin
} = require('../controllers/termController');
// Importamos los middlewares para exigir sesión iniciada y, cuando aplique, permiso de administrador
const { verificarSesion, soloAdministrador } = require('../middlewares/authMiddleware');

// Rutas para usuarios autenticados (requieren token válido mediante verificarSesion):
// Busca o lista términos filtrados por palabra o lenguaje
router.get('/', verificarSesion, buscarTerminos);
// Obtiene únicamente los términos creados por el usuario que inició sesión
router.get('/mine', verificarSesion, obtenerMisTerminos);
// Ejecuta el análisis de Machine Learning sobre los términos del usuario
router.get('/ml/analyze', verificarSesion, analizarConML);
// Genera una vista previa de un término usando la IA de Groq
router.post('/ai-preview', verificarSesion, generarVistaPreviaIA);
// Guarda un nuevo término en la base de datos usando transacción
router.post('/', verificarSesion, crearTermino);

// Ruta protegida para el panel de estadísticas: exige sesión válida y rol de administrador
router.get('/admin/stats', verificarSesion, soloAdministrador, obtenerEstadisticasAdmin);
// Consulta un término específico por su ID (se pone al final para no chocar con rutas fijas como /mine o /ml/analyze)
router.get('/:id', verificarSesion, obtenerTerminoPorId);

// Exportamos el router para conectarlo en el servidor principal
module.exports = router;