// middlewares/authMiddleware.js
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Revisa que la petición traiga un token válido y consulta el rol actual en la BD.
// nunca se confía en lo que mande el cliente.
async function verificarSesion(req, res, next) {
    try {
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

        if (!token) {
            return res.status(401).json({ message: 'No autorizado: falta token de sesión' });
        }

        // Verificamos el token con nuestra clave secreta del .env
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Buscamos al usuario en la base de datos para tener su rol actualizado
        const usuario = await User.findById(decoded.userId);
        if (!usuario || !User.esUsuarioValido(usuario)) {
            return res.status(401).json({ message: 'Usuario no válido o inexistente' });
        }

        // Guardamos los datos limpios del usuario
        req.user = {
            id: usuario._id,
            name: usuario.name,
            email: usuario.email,
            role: usuario.role
        };

        next();
    } catch (err) {
        return res.status(401).json({ message: 'Token inválido o expirado' });
    }
}

// Revisa que el usuario autenticado tenga rol de 'administrador'
// Si es 'cliente' o no cumple, rechaza la petición
function soloAdministrador(req, res, next) {
    if (!req.user || req.user.role !== 'administrador') {
        return res.status(403).json({ message: 'Acceso denegado: se requiere rol de administrador' });
    }
    next();
}

module.exports = { verificarSesion, soloAdministrador };