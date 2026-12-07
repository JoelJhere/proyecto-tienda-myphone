const express = require('express');
const router = express.Router();
const db = require('../db'); 

// ==========================================
// 🛡️ EL GUARDIA: MIDDLEWARE PARA REVISAR EL ROL
// ==========================================
const soloAdmin = (req, res, next) => {
    // Si el rol NO es admin, lo bloqueamos automáticamente
    if (req.usuario.rol !== 'admin') {
        return res.status(403).json({ 
            error: "🔒 Acceso denegado. Solo el administrador puede modificar el inventario." 
        });
    }
    // Si es admin, le permitimos continuar con la petición
    next();
};

// 1. OBTENER TODOS LOS PRODUCTOS (Libre para todos los cajeros)
router.get('/', (req, res) => {
    // Los ordenamos alfabéticamente para que en el frontend se vean más ordenados
    // Se le puede poner un LIMIT alto (ej. 5000) por seguridad a largo plazo
    const query = 'SELECT * FROM productos ORDER BY nombre ASC LIMIT 5000';
    db.query(query, (err, results) => {
        if (err) {
            console.error("❌ Error al cargar productos:", err);
            return res.status(500).json({ error: 'Error interno al cargar el inventario' });
        }
        res.json(results);
    });
});

// 2. CREAR UN NUEVO PRODUCTO (Blindado con soloAdmin)
router.post('/', soloAdmin, (req, res) => {
    const { codigo_barras, nombre, precio_compra, precio_venta, stock, categoria_id } = req.body;

    // Saneamiento de datos: Aseguramos que los números sean números y no rompan la BD
    const pCompra = parseFloat(precio_compra) || 0;
    const pVenta = parseFloat(precio_venta) || 0;
    const cantStock = parseInt(stock) || 0;
    const catId = categoria_id || null; 
    const codBarras = codigo_barras || `MYP-${Date.now().toString().slice(-6)}`; // Auto-generar si viene vacío

    const query = `INSERT INTO productos (codigo_barras, nombre, precio_compra, precio_venta, stock, categoria_id) 
                   VALUES (?, ?, ?, ?, ?, ?)`;
                             
    db.query(query, [codBarras, nombre, pCompra, pVenta, cantStock, catId], (err, results) => {
        if (err) {
            // Manejo específico si el código de barras ya existe (Error 1062)
            if (err.errno === 1062) {
                return res.status(400).json({ error: 'El código de barras ya está asignado a otro producto.' });
            }
            console.error("❌ Error al crear producto:", err);
            return res.status(500).json({ error: 'Error interno al guardar el producto' });
        }
        res.json({ mensaje: 'Producto guardado con éxito', id: results.insertId });
    });
});

// 3. ELIMINAR UN PRODUCTO (Seguridad de Historial + soloAdmin)
router.delete('/:id', soloAdmin, (req, res) => {
  const { id } = req.params;
  const query = 'DELETE FROM productos WHERE id = ?';
  
  db.query(query, [id], (err, result) => {
    if (err) {
      // Manejo específico si el producto ya está en una venta (Error 1451: Llave Foránea)
      if (err.errno === 1451) {
          return res.status(400).json({ 
              error: 'No se puede eliminar porque este producto ya tiene ventas registradas en el historial. Se sugiere editar su stock a 0.' 
          });
      }
      console.error('❌ Error al eliminar producto:', err);
      return res.status(500).json({ error: 'Error al intentar eliminar el producto' });
    }

    // Validamos que realmente se haya borrado algo
    if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'El producto no existe o ya fue eliminado.' });
    }

    res.json({ message: 'Producto eliminado correctamente' });
  });
});

// 4. ACTUALIZAR UN PRODUCTO (Blindado con soloAdmin)
router.put('/:id', soloAdmin, (req, res) => {
  const { id } = req.params;
  const { codigo_barras, nombre, precio_compra, precio_venta, stock } = req.body;
  
  // Saneamiento de datos
  const pCompra = parseFloat(precio_compra) || 0;
  const pVenta = parseFloat(precio_venta) || 0;
  const cantStock = parseInt(stock) || 0;

  const query = `
    UPDATE productos 
    SET codigo_barras = ?, nombre = ?, precio_compra = ?, precio_venta = ?, stock = ? 
    WHERE id = ?
  `;
  
  db.query(query, [codigo_barras, nombre, pCompra, pVenta, cantStock, id], (err, result) => {
    if (err) {
      // Manejo específico si le cambian el código a uno que ya existe (Error 1062)
      if (err.errno === 1062) {
          return res.status(400).json({ error: 'Ese código de barras ya pertenece a otro producto.' });
      }
      console.error('❌ Error al actualizar producto:', err);
      return res.status(500).json({ error: 'Error al actualizar el producto' });
    }

    if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'El producto no existe.' });
    }

    res.json({ message: 'Producto actualizado correctamente' });
  });
});

module.exports = router;