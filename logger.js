const winston = require('winston');
const path = require('path');

const logger = winston.createLogger({
    level: 'error',
    // Formato: [2026-04-22 15:30:00] ERROR: Mensaje del fallo
    format: winston.format.combine(
        winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
        winston.format.printf(info => `[${info.timestamp}] ${info.level.toUpperCase()}: ${info.message}`)
    ),
    transports: [
        // 1. Guarda todo en un archivo de texto llamado 'errores.log'
        new winston.transports.File({ 
            filename: path.join(__dirname, 'errores.log'), 
            level: 'error' 
        }),
        // 2. También lo sigue mostrando en tu pantalla negra
        new winston.transports.Console() 
    ],
});

module.exports = logger;