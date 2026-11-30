//importamos
const argon2 = require('argon2');
//jsonwebtoken genera el token de sesión del usuario
const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function registrar(req, res) {
    try {
        //limpiamos es y minus
        const name = (req.body.name || '').trim();
        const email = (req.body.email || '').trim().toLowerCase();
        const password = req.body.password || '';

        //validaciones
        if (name.length < 2) {
            return res.status(400).json({ message: 'El nombre debe tener al menos 2 caracteres' });
        }
        if (!email.includes('@')) {
            return res.status(400).json({ message: 'El correo no es válido' });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: 'La contraseña debe tener al menos 6 caracteres' });
        }

        //Revisamos 
        const existe = await User.findOne({ email });
        if (existe) {
            return res.status(409).json({ message: 'Ese correo ya está registrado' });
        }

        //ncriptamos 
        const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

        //Creamos el usuario en la base de datos 
        const nuevoUsuario = await User.create({
            name,
            email,
            passwordHash,
            role: 'cliente'
        });

        //respondemos con los datos públicos del usuario
        return res.status(201).json({
            message: 'Usuario registrado correctamente',
            user: {
                id: nuevoUsuario._id,
                name: nuevoUsuario.name,
                email: nuevoUsuario.email,
                role: nuevoUsuario.role
            }
        });
    } catch (err) {
        //devolvemos estado 500 si hay un error
        return res.status(500).json({ message: 'Error al registrar usuario', error: err.message });
    }
}

//inicio de sesión: verifica correo, contraseña con Argon2id y entrega un token
async function login(req, res) {
    try {
        // Tomamos el correo y contraseña enviados desde la app o cliente API
        const email = (req.body.email || '').trim().toLowerCase();
        const password = req.body.password || '';

        //verificamos que no vengan vacíos
        if (!email || !password) {
            return res.status(400).json({ message: 'Debes ingresar correo y contraseña' });
        }

        //buscamos el usuario pidiendo explícitamente passwordHash y revisamos que sea válido
        const usuario = await User.findOne({ email }).select('+passwordHash');
        if (!usuario || !User.esUsuarioValido(usuario)) {
            return res.status(401).json({ message: 'Credenciales incorrectas' });
        }

        // somparamos las contraseñas
        const passwordValida = await argon2.verify(usuario.passwordHash, password);
        if (!passwordValida) {
            return res.status(401).json({ message: 'Credenciales incorrectas' });
        }

        //generamos un token JWT válido por 24 horas con el id del usuario
        const token = jwt.sign(
            { userId: usuario._id },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        //devolvemos el token y datos del usuario
        return res.status(200).json({
            message: 'Inicio de sesión exitoso',
            token,
            user: {
                id: usuario._id,
                name: usuario.name,
                email: usuario.email,
                role: usuario.role
            }
        });
    } catch (err) {
        return res.status(500).json({ message: 'Error al iniciar sesión', error: err.message });
    }
}

//promover un cliente a administrador 
async function promoverAAdmin(req, res) {
    try {
        //obtenemos el id del usuario
        const { id } = req.params;

        //buscamos al usuario por su id
        const usuario = await User.findById(id);
        if (!usuario) {
            return res.status(404).json({ message: 'Usuario no encontrado' });
        }

        //cambiamos su rol a 'administrador' y guardamos el cambio en MongoDB
        usuario.role = 'administrador';
        await usuario.save();

        // Confirmamos la actualización sin devolver passwordHash
        return res.status(200).json({
            message: 'Usuario promovido a administrador correctamente',
            user: {
                id: usuario._id,
                name: usuario.name,
                email: usuario.email,
                role: usuario.role
            }
        });
    } catch (err) {
        return res.status(500).json({ message: 'Error al promover usuario', error: err.message });
    }
}

//Listar usuarios válidos
async function listarUsuarios(req, res) {
    try {
        //consultamos todos los usuarios y filtramos solo los que cumplan con esUsuarioValido
        const usuariosRaw = await User.find();
        const usuariosValidos = usuariosRaw
            .filter((u) => User.esUsuarioValido(u))
            .map((u) => ({
                id: u._id,
                name: u.name,
                email: u.email,
                role: u.role
            }));

        // Regresamos la lista limpia de usuarios
        return res.status(200).json({ users: usuariosValidos });
    } catch (err) {
        return res.status(500).json({ message: 'Error al obtener usuarios', error: err.message });
    }
}

// Exportamos las funciones para conectarlas en las rutas de autenticación
module.exports = { registrar, login, promoverAAdmin, listarUsuarios };