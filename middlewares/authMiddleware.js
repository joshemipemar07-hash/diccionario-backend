// middlewares/authMiddleware.js
// Importamos jsonwebtoken para revisar que el token enviado en la petición sea auténtico
const jwt = require('jsonwebtoken');
// Importamos el modelo User para consultar al usuario y validar sus datos en MongoDB
const User = require('../models/User');

// Revisa que la petición traiga un token válido y consulta el rol actual en la BD.
// Nunca se confía en lo que mande el cliente.
async function verificarSesion(req, res, next) {
    try {
        // Leemos la cabecera Authorization y extraemos el token si empieza con "Bearer "
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

        // Si no viene token, bloqueamos la petición con error 401 (no autorizado)
        if (!token) {
            return res.status(401).json({ message: 'No autorizado: falta token de sesión' });
        }

        // Verificamos el token con nuestra clave secreta del .env para confirmar que no fue alterado
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Buscamos al usuario en la base de datos para tener su rol actualizado al momento
        const usuario = await User.findById(decoded.userId);
        if (!usuario || !User.esUsuarioValido(usuario)) {
            return res.status(401).json({ message: 'Usuario no válido o inexistente' });
        }

        // Guardamos los datos limpios del usuario en req.user para que los controladores los usen
        req.user = {
            id: usuario._id,
            name: usuario.name,
            email: usuario.email,
            role: usuario.role
        };

        // Si todo pasó bien, dejamos continuar hacia la siguiente función o ruta
        next();
    } catch (err) {
        // Si el token está vencido, mal formado o no coincide con la firma, rechazamos la petición
        return res.status(401).json({ message: 'Token inválido o expirado' });
    }
}

// Revisa que el usuario autenticado tenga rol de 'administrador'.
// Si es 'cliente' o no cumple, rechaza la petición con error 403 (prohibido).
function soloAdministrador(req, res, next) {
    if (!req.user || req.user.role !== 'administrador') {
        return res.status(403).json({ message: 'Acceso denegado: se requiere rol de administrador' });
    }
    // Si sí es administrador, le permitimos pasar a la ruta protegida
    next();
}

// Exportamos ambos middlewares para proteger las rutas correspondientes
module.exports = { verificarSesion, soloAdministrador };