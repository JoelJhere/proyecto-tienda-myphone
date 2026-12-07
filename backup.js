const { exec } = require('child_process');
const cron = require('node-cron');
const path = require('path');
const fs = require('fs');
require('dotenv').config();

// 1. Creamos la carpeta 'backups' automáticamente si no existe
const backupDir = path.join(__dirname, 'backups');
if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir);
}

console.log("⏰ Sistema de Backups Automatizados Activado.");

// 2. Programamos el reloj: "0 3 * * *" significa "Todos los días a las 3:00 AM"
cron.schedule('0 3 * * *', () => {
    console.log("Iniciando copia de seguridad...");
    
    // Obtenemos la fecha de hoy para el nombre del archivo (Ej. backup_2026-04-22.sql)
    const fecha = new Date().toISOString().split('T')[0];
    const fileName = `backup_myphone_${fecha}.sql`;
    const filePath = path.join(backupDir, fileName);

    // 3. Armamos el comando de MySQL para exportar la base de datos
    // Comando optimizado para el Servidor VPS en Ubuntu (Linux)
    const dumpCommand = `mysqldump -h ${process.env.DB_HOST} -u ${process.env.DB_USER} -p${process.env.DB_PASSWORD} ${process.env.DB_NAME} > "${filePath}"`;
    // 4. Ejecutamos el comando en la consola del servidor
    exec(dumpCommand, (error, stdout, stderr) => {
        if (error) {
            console.error(`❌ Error al crear el backup: ${error.message}`);
            return;
        }
        console.log(`✅ Copia de seguridad guardada exitosamente: ${fileName}`);
        
        // Para que el disco duro no se llene, borramos los archivos de más de 30 días
        borrarBackupsViejos();
    });
});

function borrarBackupsViejos() {
    fs.readdir(backupDir, (err, files) => {
        if (err) return console.error("Error leyendo directorio de backups");
        
        const hoy = new Date().getTime();
        const limiteDias = 30 * 24 * 60 * 60 * 1000; // 30 días en milisegundos

        files.forEach(file => {
            const filePath = path.join(backupDir, file);
            fs.stat(filePath, (err, stats) => {
                if (err) return;
                // Si el archivo es más viejo que 30 días, lo borramos
                if (hoy - stats.mtime.getTime() > limiteDias) {
                    fs.unlink(filePath, err => {
                        if (!err) console.log(`🗑️ Backup antiguo eliminado: ${file}`);
                    });
                }
            });
        });
    });
}