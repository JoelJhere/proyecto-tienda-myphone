const express = require('express');
const router = express.Router();
const db = require('../db');
const logger = require('../logger');

// 1. PROCESAR UNA NUEVA VENTA
router.post('/', (req, res) => {
    console.log("🛒 Nueva petición de venta recibida...");
    
    const { total, tipoDocumento, tipoPago, carrito, cliente_documento, cliente_nombre, cliente_direccion } = req.body;
    const usuario_id = req.usuario.id; 

    const queryVenta = `
      INSERT INTO ventas 
      (usuario_id, tipo_comprobante, metodo_pago, total, fecha_venta, cliente_documento, cliente_nombre, cliente_direccion) 
      VALUES (?, ?, ?, ?, NOW(), ?, ?, ?)
    `;
    
    db.query(queryVenta, [usuario_id, tipoDocumento, tipoPago, total, cliente_documento, cliente_nombre, cliente_direccion], async (err, resultVenta) => {
        if (err) {
            console.error("❌ ERROR AL CREAR EL TICKET EN BD:", err); 
            return res.status(500).json({ error: 'Error al registrar la venta principal' });
        }

        const ventaId = resultVenta.insertId; 
        console.log(`✅ Ticket creado con el ID: ${ventaId}. Guardando items...`);

        const procesarItems = carrito.map(item => {
            return new Promise((resolve, reject) => {
                const subtotal_item = (item.cantidad * item.precio) - (item.descuento || 0);

                if (item.es_servicio) {
                    const queryDetalleSrv = 'INSERT INTO detalle_ventas (venta_id, producto_id, servicio_id, cantidad, precio_unitario, subtotal) VALUES (?, NULL, ?, ?, ?, ?)';
                    db.query(queryDetalleSrv, [ventaId, item.servicio_db_id, item.cantidad, item.precio, subtotal_item], (err) => {
                        if(err) { console.error(`❌ Error servicio:`, err); reject(err); } else { resolve(); }
                    });
                } else {
                    const queryDetalleProd = 'INSERT INTO detalle_ventas (venta_id, producto_id, servicio_id, cantidad, precio_unitario, subtotal) VALUES (?, ?, NULL, ?, ?, ?)';
                    db.query(queryDetalleProd, [ventaId, item.id, item.cantidad, item.precio, subtotal_item], (err) => {
                        if(err) { console.error(`❌ Error producto:`, err); reject(err); }
                        else {
                            const queryStock = 'UPDATE productos SET stock = stock - ? WHERE id = ?';
                            db.query(queryStock, [item.cantidad, item.id], (err) => {
                                if(err) { console.error(`❌ Error restando stock:`, err); reject(err); } else { resolve(); }
                            });
                        }
                    });
                }
            });
        });

        // Esperamos a que TODOS los items se guarden y descuenten antes de ir a SUNAT
        Promise.all(procesarItems)
            .then(async () => {
                console.log("✅ Venta y stock procesados localmente.");

                // --- INICIO DE LÓGICA DE FACTURACIÓN ELECTRÓNICA (NUBEFACT) ---
                
                if (tipoDocumento === 'Ticket Simple') {
                    return res.json({ mensaje: 'Venta registrada con éxito (Interna)', venta_id: ventaId });
                }

                console.log("📡 Conectando con servidor de SUNAT/Nubefact...");

                const itemsSunat = carrito.map(item => {
                    const subtotalItem = (item.precio * item.cantidad) - (item.descuento || 0);
                    return {
                        "unidad_de_medida": item.es_servicio ? "ZZ" : "NIU",
                        "codigo": item.codigo || "PROD-" + item.id,
                        "descripcion": item.nombre,
                        "cantidad": item.cantidad,
                        "valor_unitario": (item.precio / 1.18).toFixed(2),
                        "precio_unitario": parseFloat(item.precio).toFixed(2),
                        "subtotal": (subtotalItem / 1.18).toFixed(2),
                        "tipo_de_igv": "1", 
                        "igv": (subtotalItem - (subtotalItem / 1.18)).toFixed(2),
                        "total": subtotalItem.toFixed(2),
                        "anticipo_regularizacion": "false"
                    };
                });

                const dataSunat = {
                    "operacion": "generar_comprobante",
                    "tipo_de_comprobante": tipoDocumento === 'Factura' ? "1" : "2",
                    "serie": tipoDocumento === 'Factura' ? "FFF1" : "BBB1", 
                    "numero": ventaId, // Usamos el ID correlativo de tu MySQL
                    "sunat_transaction": "1",
                    "cliente_tipo_de_documento": tipoDocumento === 'Factura' ? "6" : (cliente_documento ? "1" : "-"),
                    "cliente_numero_de_documento": cliente_documento || "00000000",
                    "cliente_denominacion": cliente_nombre || "PÚBLICO EN GENERAL",
                    "cliente_direccion": cliente_direccion || "",
                    "fecha_de_emision": new Date().toISOString().split('T')[0],
                    "moneda": "1",
                    "porcentaje_de_igv": "18.00",
                    "total_gravada": (total / 1.18).toFixed(2),
                    "total_igv": (total - (total / 1.18)).toFixed(2),
                    "total": parseFloat(total).toFixed(2),
                    "enviar_automaticamente_a_la_sunat": "true",
                    "items": itemsSunat
                };

                try {
                    const response = await fetch(process.env.NUBEFACT_URL, {
                        method: 'POST',
                        headers: {
                            'Authorization': `Bearer ${process.env.NUBEFACT_TOKEN}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify(dataSunat)
                    });

                    const resultApi = await response.json();

                    if (!response.ok) {
                        console.error("❌ Nubefact rechazó los datos:", resultApi.errors);
                        return res.status(400).json({ 
                            error: `La venta se guardó en inventario, pero falló la emisión electrónica: ${resultApi.errors}` 
                        });
                    }

                    console.log("✅ ¡Comprobante electrónico generado! PDF:", resultApi.enlace_del_pdf);
                    
                    res.json({ 
                        mensaje: 'Venta registrada con éxito en BD y SUNAT', 
                        venta_id: ventaId,
                        pdf_sunat: resultApi.enlace_del_pdf 
                    });

                } catch (error) {
                    console.error("❌ Error de red conectando con Nubefact:", error);
                    res.status(500).json({ error: 'Venta guardada localmente, pero no se pudo contactar a la SUNAT por problemas de red.' });
                }
            })
            .catch((error) => {
                console.error("⚠️ Hubo un error procesando algunos items de la venta.");
                res.status(500).json({ error: 'La venta se registró pero hubo un problema descontando el stock.', venta_id: ventaId });
            });
    });
});

// 2. OBTENER EL HISTORIAL DE VENTAS
router.get('/', (req, res) => {
    const query = `
        SELECT v.id, v.tipo_comprobante, v.metodo_pago, v.total, v.fecha_venta, 
               v.cliente_documento, v.cliente_nombre, v.cliente_direccion,
               u.nombre AS cajero_nombre,
               SUM(CASE WHEN dv.producto_id IS NOT NULL THEN 1 ELSE 0 END) as cant_productos,
               SUM(CASE WHEN dv.servicio_id IS NOT NULL THEN 1 ELSE 0 END) as cant_servicios
        FROM ventas v
        LEFT JOIN usuarios u ON v.usuario_id = u.id
        LEFT JOIN detalle_ventas dv ON v.id = dv.venta_id
        GROUP BY v.id
        ORDER BY v.fecha_venta DESC
        LIMIT 2000
    `;
    
    db.query(query, (err, resultados) => {
        if (err) {
            console.error("Error al obtener historial:", err);
            return res.status(500).json({ error: 'Error al consultar historial' });
        }
        res.json(resultados);
    });
});

// 3. OBTENER EL DETALLE DE UNA VENTA
router.get('/:id/detalle', (req, res) => {
    const ventaId = req.params.id;

    const query = `
        SELECT 
            dv.cantidad, 
            dv.precio_unitario, 
            dv.subtotal, 
            COALESCE(p.nombre, CONCAT('Reparación: ', s.equipo, ' ', s.modelo)) AS nombre_producto 
        FROM detalle_ventas dv
        LEFT JOIN productos p ON dv.producto_id = p.id
        LEFT JOIN servicios s ON dv.servicio_id = s.id
        WHERE dv.venta_id = ?
    `;
    
    db.query(query, [ventaId], (err, resultados) => {
        if (err) {
            console.error("Error al obtener detalle de venta:", err);
            return res.status(500).json({ error: 'Error al consultar el detalle' });
        }
        res.json(resultados);
    });
});

module.exports = router;