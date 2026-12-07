const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');

require('dotenv').config(); // Carga las variables de entorno
require('./backup'); // <--- Inicia el sistema de copias de seguridad automático

const app = express();

// IMPORTANTE: Importamos el Pool de conexiones desde tu archivo db.js
// (Asegúrate de que tu db.js use mysql.createPool en lugar de createConnection)
const db = require('./db'); 
const logger = require('./logger'); // <--- Agrega esta línea
require('./backup'); // <--- Inicia el sistema de copias de seguridad automático

// --- CONFIGURACIÓN DE SEGURIDAD CORS ---
const dominiosPermitidos = [
    'http://localhost:5173', // Tu React local (Vite suele usar 5173)
    'http://localhost:3000', 
    process.env.FRONTEND_URL // La futura URL de la tienda en internet
];

app.use(cors({
    origin: function (origin, callback) {
        if (!origin || dominiosPermitidos.indexOf(origin) !== -1) {
            callback(null, true);
        } else {
            callback(new Error('Bloqueado por CORS - Origen no autorizado'));
        }
    }
}));

app.use(express.json());

// Middleware global para atrapar errores inesperados
app.use((err, req, res, next) => {
    logger.error(`Error inesperado en ruta ${req.url} - Detalles: ${err.message}`);
    res.status(500).json({ error: 'Error interno del servidor' });
});

// Obtenemos la clave secreta desde el archivo .env (Si no existe, usa una por defecto temporal)
const CLAVE_SECRETA = process.env.JWT_SECRET || "clave_temporal_segura_2026"; 

// --- VERIFICAR TOKEN (EL GUARDIA) ---
const verificarToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; 

    if (!token) {
        return res.status(403).json({ mensaje: 'Acceso denegado. Se requiere Token.' });
    }

    jwt.verify(token, CLAVE_SECRETA, (err, usuarioDecodificado) => {
        if (err) {
            return res.status(403).json({ mensaje: 'Token inválido o expirado.' });
        }
        req.usuario = usuarioDecodificado;
        next(); 
    });
};

// --- RUTA DE LOGIN (CONECTADA A MYSQL) ---
app.post('/api/login', (req, res) => {
    const { usuario, password } = req.body; 

    const query = 'SELECT id, nombre, email, rol FROM usuarios WHERE email = ? AND password = ? AND estado = 1';
    
    db.query(query, [usuario, password], (err, results) => {
        if (err) {
            console.error("❌ Error en Login:", err);
            return res.status(500).json({ mensaje: 'Error interno del servidor' });
        }

        if (results.length > 0) {
            const user = results[0];

            const token = jwt.sign(
                { id: user.id, nombre: user.nombre, rol: user.rol }, 
                CLAVE_SECRETA, 
                { expiresIn: '8h' } // Caduca a las 8 horas (Turno laboral normal)
            );

            res.json({ 
                mensaje: 'Autenticación exitosa', 
                token: token,
                nombre: user.nombre,
                rol: user.rol
            });
        } else {
            res.status(401).json({ mensaje: 'Usuario o contraseña incorrectos' });
        }
    });
});

// --- RUTAS DEL SISTEMA ---
const productosRoutes = require('./routes/productos');
app.use('/api/productos', verificarToken, productosRoutes);

const ventasRoutes = require('./routes/ventas');
app.use('/api/ventas', verificarToken, ventasRoutes);

const dashboardRoutes = require('./routes/dashboard');
app.use('/api/dashboard', verificarToken, dashboardRoutes);

const serviciosRoutes = require('./routes/servicios');
app.use('/api/servicios', verificarToken, serviciosRoutes);

// Levantar el servidor
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en el puerto ${PORT}`);
});