//Importamos
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Revisa que la petición traiga un token válido y consulta el rol actual en la BD.
async function verificarSesion(req, res, next) {
    try {
        //leemos la cabecera Authorization y extraemos el token si empieza con "Bearer "
        const authHeader = req.headers.authorization || '';
        const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

        //si no viene token
        if (!token) {
            return res.status(401).json({ message: 'No autorizado: falta token de sesión' });
        }

        //verificamos el token con nuestra clave secreta del .env para confirmar que no fue alterado
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        //buscamos al usuario en la base de datos para tener su rol actualizado al momento
        const usuario = await User.findById(decoded.userId);
        if (!usuario || !User.esUsuarioValido(usuario)) {
            return res.status(401).json({ message: 'Usuario no válido o inexistente' });
        }

        //guardamos los datos limpios del usuario en req.user para que los controladores los usen
        req.user = {
            id: usuario._id,
            name: usuario.name,
            email: usuario.email,
            role: usuario.role
        };

        next();
    } catch (err) {
        //si el token está vencido
        return res.status(401).json({ message: 'Token inválido o expirado' });
    }
}

// Revisa que el usuario autenticado tenga rol de 'administrador'
// Si es 'cliente' o no cumple
function soloAdministrador(req, res, next) {
    if (!req.user || req.user.role !== 'administrador') {
        return res.status(403).json({ message: 'Acceso denegado: se requiere rol de administrador' });
    }
    //si sí es administrador, le permitimos pasar a la ruta protegida
    next();
}

module.exports = { verificarSesion, soloAdministrador };