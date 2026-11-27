// Importamos Express y creamos un enrutador para agrupar las rutas de usuarios y autenticación
const express = require('express');
const router = express.Router();
// Importamos las funciones del controlador de autenticación
const {
    registrar,
    login,
    promoverAAdmin,
    listarUsuarios
} = require('../controllers/authController');
// Importamos los middlewares que revisan el token de sesión y el rol de administrador
const { verificarSesion, soloAdministrador } = require('../middlewares/authMiddleware');

// Rutas públicas: cualquiera puede registrarse o iniciar sesión sin llevar token previo
router.post('/register', registrar);
router.post('/login', login);

// Rutas protegidas, solo para administrador: primero validan sesión, luego rol admin y al final ejecutan la acción
router.get('/users', verificarSesion, soloAdministrador, listarUsuarios);
router.patch('/users/:id/promote', verificarSesion, soloAdministrador, promoverAAdmin);

// Exportamos el router para conectarlo en el archivo principal del servidor
module.exports = router;