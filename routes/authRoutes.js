const express = require('express');
const router = express.Router();
const {
    registrar,
    login,
    promoverAAdmin,
    listarUsuarios
} = require('../controllers/authController');
const { verificarSesion, soloAdministrador } = require('../middlewares/authMiddleware');

// Rutas públicas
router.post('/register', registrar);
router.post('/login', login);

// R p, solo para admin
router.get('/users', verificarSesion, soloAdministrador, listarUsuarios);
router.patch('/users/:id/promote', verificarSesion, soloAdministrador, promoverAAdmin);

module.exports = router;