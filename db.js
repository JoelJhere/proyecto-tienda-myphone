const mysql = require('mysql2');
require('dotenv').config();
const logger = require('./logger');

// 1. Creamos el POOL (Los 10 telefonistas automáticos)
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10, // Máximo 10 conexiones simultáneas
    queueLimit: 0
});

// 2. Hacemos un "Ping" de prueba para confirmar que MySQL está vivo
pool.getConnection((err, connection) => {
    if (err) {
        console.error('❌ Error conectando a la base de datos:', err.message);
        if (err.code === 'PROTOCOL_CONNECTION_LOST') {
            console.error('⚠️ La conexión a la base de datos fue cerrada.');
        }
        if (err.code === 'ER_CON_COUNT_ERROR') {
            console.error('⚠️ La base de datos tiene demasiadas conexiones.');
        }
        if (err.code === 'ECONNREFUSED') {
            console.error('⚠️ La conexión a la base de datos fue rechazada.');
        }
        return;
    }
    
    if (connection) {
        console.log('✅ ¡Conexión exitosa al Pool de MySQL desde db.js!');
        connection.release(); 
    }
});

// 3. Exportamos el pool
// (Lo exportamos directamente. Tus rutas como ventas.js usan db.query, 
// y el pool soporta pool.query perfectamente por detrás)
module.exports = pool;