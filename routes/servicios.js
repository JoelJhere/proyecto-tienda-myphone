const express = require('express');
const router = express.Router();
const db = require('../db');

// 1. Obtener servicios (Protegido contra colapso de RAM a largo plazo)
router.get('/', (req, res) => {
    // LIMIT 1500 asegura que carguen todos los pendientes actuales y el historial reciente para garantías.
    const query = 'SELECT * FROM servicios ORDER BY fecha_recepcion DESC LIMIT 1500';
    
    db.query(query, (err, resultados) => {
        if (err) {
            console.error("❌ Error al obtener servicios:", err);
            return res.status(500).json({ error: 'Error interno al obtener servicios' });
        }
        res.json(resultados);
    });
});

// 2. Registrar un nuevo equipo en reparación (Validación segura)
router.post('/', (req, res) => {
    const { nombre_referencia, equipo, modelo, descripcion, precio } = req.body;
    
    // Filtros de seguridad para evitar que valores nulos rompan la Base de Datos
    const precioSeguro = parseFloat(precio) || 0;
    const refSegura = nombre_referencia || 'Sin Nombre';
    const equipoSeguro = equipo || 'Desconocido';
    const modeloSeguro = modelo || 'General';
    const descSegura = descripcion || '';

    const query = 'INSERT INTO servicios (nombre_referencia, equipo, modelo, descripcion, precio) VALUES (?, ?, ?, ?, ?)';
    
    db.query(query, [refSegura, equipoSeguro, modeloSeguro, descSegura, precioSeguro], (err, result) => {
        if (err) {
            console.error("❌ Error al registrar servicio:", err);
            return res.status(500).json({ error: 'Error al registrar servicio en BD' });
        }
        // Devolvemos el ID para generar el Código de Barras instantáneamente
        res.json({ mensaje: 'Servicio registrado', servicio_id: result.insertId });
    });
});

// 3. Buscar un servicio específico por su ID (Para el escáner)
router.get('/:id', (req, res) => {
    const { id } = req.params;
    const query = 'SELECT * FROM servicios WHERE id = ?';
    
    db.query(query, [id], (err, resultados) => {
        if (err) {
            console.error("❌ Error al buscar servicio específico:", err);
            return res.status(500).json({ error: 'Error interno del servidor' });
        }
        if (resultados.length === 0) return res.status(404).json({ error: 'Servicio no encontrado' });
        
        res.json(resultados[0]);
    });
});

// 4. Marcar un servicio como REALIZADO (Evitar Falsos Positivos)
router.put('/:id/estado', (req, res) => {
    const { id } = req.params;
    const query = "UPDATE servicios SET estado = 'REALIZADO' WHERE id = ?";
    
    db.query(query, [id], (err, result) => {
        if (err) {
            console.error("❌ Error al actualizar estado del servicio:", err);
            return res.status(500).json({ error: 'Error al actualizar estado en BD' });
        }
        
        // Validación Estrella: Verificamos si realmente se encontró y actualizó el equipo
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'No se encontró el servicio para actualizar' });
        }

        res.json({ mensaje: 'Estado actualizado a REALIZADO exitosamente' });
    });
});

module.exports = router;