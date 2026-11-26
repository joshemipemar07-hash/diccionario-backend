// controllers/authController.js
const argon2 = require('argon2');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Registro de nuevo usuario: siempre entra como 'cliente'.
// Si alguien intenta mandar "role": "administrador" en el cuerpo, se ignora.
async function registrar(req, res) {
    try {
        const name = (req.body.name || '').trim();
        const email = (req.body.email || '').trim().toLowerCase();
        const password = req.body.password || '';

        // Validación básica de campos obligatorios y formato
        if (name.length < 2) {
            return res.status(400).json({ message: 'El nombre debe tener al menos 2 caracteres' });
        }
        if (!email.includes('@')) {
            return res.status(400).json({ message: 'El correo no es válido' });
        }
        if (password.length < 6) {
            return res.status(400).json({ message: 'La contraseña debe tener al menos 6 caracteres' });
        }

        // Revisamos
        const existe = await User.findOne({ email });
        if (existe) {
            return res.status(409).json({ message: 'Ese correo ya está registrado' });
        }

        // Hasheamos con trAgon2id
        const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

        // Creamos el usuario forzando role: 'cliente'
        const nuevoUsuario = await User.create({
            name,
            email,
            passwordHash,
            role: 'cliente'
        });

        // Respondemos sin incluir passwordHash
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
        return res.status(500).json({ message: 'Error al registrar usuario', error: err.message });
    }
}

// Inicio de sesión: verifica, contraseña con Argon2id,token
async function login(req, res) {
    try {
        const email = (req.body.email || '').trim().toLowerCase();
        const password = req.body.password || '';

        if (!email || !password) {
            return res.status(400).json({ message: 'Debes ingresar correo y contraseña' });
        }

        // Pedimos passwordHash del email y verifica dos cosita si existe y si sus datos estan guardados
        const usuario = await User.findOne({ email }).select('+passwordHash');
        if (!usuario || !User.esUsuarioValido(usuario)) {
            return res.status(401).json({ message: 'Credenciales incorrectas' });
        }

        // Verificamos contraseña contra el hash de Argon2id
        const passwordValida = await argon2.verify(usuario.passwordHash, password);
        if (!passwordValida) {
            return res.status(401).json({ message: 'Credenciales incorrectas' });
        }

        const token = jwt.sign(
            { userId: usuario._id },
            process.env.JWT_SECRET,
            { expiresIn: '24h' }
        );

        // Nunca devolvemos passwordHash en la respuesta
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

// Promover un clientesito (solo puede ejecutarlo un admin)
async function promoverAAdmin(req, res) {
    try {
        const { id } = req.params;

        const usuario = await User.findById(id);
        if (!usuario) {
            return res.status(404).json({ message: 'Usuario no encontrado' });
        }

        // Actualizamos el rol 
        usuario.role = 'administrador';
        await usuario.save();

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

// Listar usuarios válidos (útil para administración; excluye registros inválidos de la BD)
async function listarUsuarios(req, res) {
    try {
        const usuariosRaw = await User.find();
        const usuariosValidos = usuariosRaw
            .filter((u) => User.esUsuarioValido(u))
            .map((u) => ({
                id: u._id,
                name: u.name,
                email: u.email,
                role: u.role
            }));

        return res.status(200).json({ users: usuariosValidos });
    } catch (err) {
        return res.status(500).json({ message: 'Error al obtener usuarios', error: err.message });
    }
}

module.exports = { registrar, login, promoverAAdmin, listarUsuarios };