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

// Rutas para usuarios autenticados
router.get('/', verificarSesion, buscarTerminos);
router.get('/mine', verificarSesion, obtenerMisTerminos);
router.get('/ml/analyze', verificarSesion, analizarConML);
router.post('/ai-preview', verificarSesion, generarVistaPreviaIA);
router.post('/', verificarSesion, crearTermino);

// Ruta del panel de estadísticas 
router.get('/admin/stats', verificarSesion, soloAdministrador, obtenerEstadisticasAdmin);
router.get('/:id', verificarSesion, obtenerTerminoPorId);

module.exports = router;