const express = require('express');
const router = express.Router();
const db = require('../db');

const queryAsync = (query, params = []) => {
    return new Promise((resolve, reject) => {
        db.query(query, params, (err, results) => {
            if (err) reject(err);
            else resolve(results);
        });
    });
};

router.get('/', async (req, res) => {
    try {
        // 1. Ingresos de Hoy (SARGable: Usamos rangos en vez de funciones en la columna)
        const queryHoy = `
            SELECT IFNULL(SUM(total), 0) as ingresos_hoy, COUNT(id) as ventas_hoy 
            FROM ventas 
            WHERE fecha_venta >= CURDATE() AND fecha_venta < DATE_ADD(CURDATE(), INTERVAL 1 DAY)
        `;

        // 2. Top 5 Más Vendidos (SARGable: Restamos los días de la semana a hoy)
        const queryTop = `
            SELECT p.id, p.nombre, SUM(dv.cantidad) as total_vendido 
            FROM detalle_ventas dv 
            JOIN ventas v ON dv.venta_id = v.id 
            JOIN productos p ON dv.producto_id = p.id 
            WHERE v.fecha_venta >= DATE_ADD(CURDATE(), INTERVAL -WEEKDAY(CURDATE()) DAY)
            GROUP BY p.id, p.nombre 
            ORDER BY total_vendido DESC LIMIT 5
        `;

        // 3. Productos Estancados
        const queryEstancados = `
            SELECT p.id, p.nombre, p.stock, MAX(v.fecha_venta) as ultima_venta 
            FROM productos p 
            LEFT JOIN detalle_ventas dv ON p.id = dv.producto_id 
            LEFT JOIN ventas v ON dv.venta_id = v.id 
            WHERE p.stock > 0
            GROUP BY p.id, p.nombre, p.stock 
            HAVING MAX(v.fecha_venta) < DATE_SUB(NOW(), INTERVAL 6 MONTH) OR MAX(v.fecha_venta) IS NULL 
            ORDER BY ultima_venta ASC LIMIT 10
        `;

        // 4. Gráfico
        const queryGrafico = `
            SELECT DATE_FORMAT(fecha_venta, '%d/%m') as fecha, SUM(total) as total 
            FROM ventas 
            WHERE fecha_venta >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) 
            GROUP BY DATE_FORMAT(fecha_venta, '%d/%m'), DATE(fecha_venta) 
            ORDER BY DATE(fecha_venta) ASC
        `;

        const [resHoy, resTop, resEstancados, resGrafico] = await Promise.all([
            queryAsync(queryHoy),
            queryAsync(queryTop),
            queryAsync(queryEstancados),
            queryAsync(queryGrafico)
        ]);

        // Construimos el objeto final
        const estadisticas = {
            kpis: resHoy[0] || { ingresos_hoy: 0, ventas_hoy: 0 },
            topVentas: resTop,
            estancados: resEstancados,
            grafico: resGrafico
        };

        res.json(estadisticas);

    } catch (error) {
        // Si CUALQUIERA de las 4 falla, lo atrapamos aquí limpiamente
        console.error("❌ Error grave en el Dashboard:", error);
        res.status(500).json({ error: 'Error al calcular las estadísticas del Dashboard' });
    }
});

module.exports = router;