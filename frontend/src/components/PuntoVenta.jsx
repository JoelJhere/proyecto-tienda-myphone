import { useState, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { QRCodeSVG } from "qrcode.react";
import logoTicket from '../assets/logo-ticket.png';

// --- FUNCIÓN PARA CONVERTIR NÚMEROS A LETRAS (REQUERIDO POR SUNAT) ---
const numeroALetras = (numero) => {
  const unidades = ['CERO', 'UNO', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
  const decenas = ['DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
  const centenas = ['CIEN', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];
  
  let numStr = numero.toFixed(2);
  let partes = numStr.split('.');
  let entero = parseInt(partes[0]);
  
  if (entero === 0) return 'CERO';
  if (entero < 10) return unidades[entero];
  if (entero < 20) return decenas[entero - 10];
  if (entero === 20) return 'VEINTE';
  if (entero < 30) return 'VEINTI' + unidades[entero - 20];
  if (entero < 100) return decenas[Math.floor(entero / 10) + 8] + (entero % 10 !== 0 ? ' Y ' + unidades[entero % 10] : '');
  if (entero === 100) return 'CIEN';
  if (entero < 1000) return centenas[Math.floor(entero / 100)] + (entero % 100 !== 0 ? ' ' + numeroALetras(entero % 100) : '');
  return entero.toString(); 
};

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================
function PuntoVenta({ productos, carrito, setCarrito, nombreCajero }) {

  const [busqueda, setBusqueda] = useState('');
  const [sugerencias, setSugerencias] = useState([]);
  const [mostrarSugerencias, setMostrarSugerencias] = useState(false);
  const [tipoDocumento, setTipoDocumento] = useState('Boleta');
  const [tipoPago, setTipoPago] = useState('Efectivo');
  const [documentoCliente, setDocumentoCliente] = useState('');
  const [nombreCliente, setNombreCliente] = useState('');
  const [direccionCliente, setDireccionCliente] = useState('');

  // Estados del Ticket
  const [mostrarTicket, setMostrarTicket] = useState(false);
  const [ticketData, setTicketData] = useState(null);
  
  const ticketRef = useRef(null);

  const handlePrint = useReactToPrint({ 
    contentRef: ticketRef,
    documentTitle: 'Ticket_Venta'
  });
  
  // Matemáticas del Carrito
  const totalGeneral = carrito.reduce((suma, item) => suma + ((item.precio * item.cantidad) - (item.descuento || 0)), 0); 
  const subTotal = totalGeneral / 1.18; 
  const igv = totalGeneral - subTotal;

  // CORRECCIÓN 1: Unificamos la URL y la preparamos para la Nube
  const API_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:3000/api`;

  // Funciones del Carrito
  const agregarAlCarrito = (producto) => {
    const existe = carrito.find(item => item.id === producto.id);
    if (existe) {
      if (existe.cantidad < producto.stock) {
        setCarrito(carrito.map(item => item.id === producto.id ? { ...item, cantidad: item.cantidad + 1 } : item));
      } else {
        alert("¡No hay suficiente stock disponible en inventario!");
      }
    } else {
      if (producto.stock > 0) {
        setCarrito([...carrito, { 
          id: producto.id, codigo: producto.codigo_barras, nombre: producto.nombre, 
          precio: producto.precio_venta, cantidad: 1, stockMaximo: producto.stock, descuento: 0
        }]);
      } else {
        alert("Este producto está agotado (Stock: 0)");
      }
    }
  };

  const modificarCantidad = (id, delta) => {
    setCarrito(carrito.map(item => {
      if (item.id === id) {
        const nuevaCantidad = item.cantidad + delta;
        if (nuevaCantidad >= 1 && nuevaCantidad <= item.stockMaximo) return { ...item, cantidad: nuevaCantidad };
      }
      return item;
    }));
  };

  const eliminarDelCarrito = (id) => setCarrito(carrito.filter(item => item.id !== id));
  const vaciarCarrito = () => { if (window.confirm("¿Seguro que deseas vaciar toda la lista?")) setCarrito([]); };

  const actualizarDescuento = (id, valorIngresado) => {
    let descuento = Math.abs(parseFloat(valorIngresado)) || 0;
    setCarrito(carrito.map(item => {
      if (item.id === id) {
        const subtotalSinDescuento = item.precio * item.cantidad;
        if (descuento > subtotalSinDescuento) descuento = subtotalSinDescuento; 
        return { ...item, descuento: descuento };
      }
      return item;
    }));
  };

  // Funciones de Búsqueda
  const quitarAcentos = (texto) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  const manejarCambioBusqueda = (e) => {
    const texto = e.target.value;
    setBusqueda(texto);
    if (texto.trim().length > 0) {
      const textoLimpio = quitarAcentos(texto);
      setSugerencias(productos.filter(p => quitarAcentos(p.codigo_barras).includes(textoLimpio) || quitarAcentos(p.nombre).includes(textoLimpio)));
      setMostrarSugerencias(true);
    } else {
      setSugerencias([]);
      setMostrarSugerencias(false);
    }
  };

  const manejarInputDocumento = (e) => {
    let valorLimpio = e.target.value.replace(/\D/g, ''); 
    
    if (tipoDocumento === 'Factura' && valorLimpio.length > 11) valorLimpio = valorLimpio.slice(0, 11);
    if (tipoDocumento === 'Boleta' && valorLimpio.length > 8) valorLimpio = valorLimpio.slice(0, 8);
    
    setDocumentoCliente(valorLimpio);

    // --- DISPARADOR SOLO PARA RUC ---
    if (tipoDocumento === 'Factura' && valorLimpio.length === 11) {
      buscarDatosDocumento(valorLimpio, 'Factura');
    }
    // El de Boleta lo dejamos apagado para evitar errores de CORS o DNI bloqueado
  };

  const seleccionarSugerencia = (producto) => { setBusqueda(producto.nombre); setMostrarSugerencias(false); };

  const realizarBusqueda = async (e) => {
    e.preventDefault(); 
    if (busqueda.trim() === '') return;

    const busquedaLimpiaInput = busqueda.trim().toUpperCase();

    if (busquedaLimpiaInput.startsWith('SRV-')) {
      const idServicio = parseInt(busquedaLimpiaInput.split('-')[1]); 
      const token = localStorage.getItem('token_myphone');
      
      try {
        const res = await fetch(`${API_URL}/servicios/${idServicio}`, { headers: { 'Authorization': `Bearer ${token}` }});
        if (!res.ok) throw new Error("Servicio no encontrado");
        const servicio = await res.json();

        if (servicio.estado === 'REALIZADO') return alert("⚠️ Este equipo ya fue entregado y cobrado.");

        const existeEnCarrito = carrito.find(item => item.id === `SRV-${servicio.id}`);
        if (existeEnCarrito) return alert("El servicio ya está en la lista de cobro.");

        setCarrito([...carrito, { 
          id: `SRV-${servicio.id}`, 
          codigo: busquedaLimpiaInput, 
          nombre: `Reparación: ${servicio.equipo} ${servicio.modelo}`, 
          precio: servicio.precio, 
          cantidad: 1, 
          stockMaximo: 1, 
          descuento: 0,
          es_servicio: true, 
          servicio_db_id: servicio.id
        }]);
        
        setBusqueda(''); 
        setMostrarSugerencias(false);
      } catch(err) {
        console.error(err); 
        alert(err.message === "Servicio no encontrado" ? "⚠️ Código de servicio inválido o no registrado." : "⚠️ Error de conexión al buscar el servicio.");
      }
      return; 
    }

    const busquedaLimpiaTildes = quitarAcentos(busqueda);
    const encontrado = productos.find(p => quitarAcentos(p.codigo_barras) === busquedaLimpiaTildes || quitarAcentos(p.nombre) === busquedaLimpiaTildes);

    if (encontrado) {
      agregarAlCarrito(encontrado); setBusqueda(''); setMostrarSugerencias(false);
    } else {
      alert("⚠️ Producto no encontrado en la base de datos.");
    }
  };

// --- BÚSQUEDA AUTOMÁTICA DE DNI / RUC (COMENTADO POR SEGURIDAD/CORS) ---
  const buscarDatosDocumento = async (numeroDocumento, tipo) => {
    // Solo ejecutamos si es Factura (RUC), ya que el DNI suele estar restringido
    if (tipo !== 'Factura') return;

    // Token real extraído de tu captura del correo
    const token = "eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJlbWFpbCI6ImpoZXJlZ2FtZXJjQGdtYWlsLmNvbSJ9.URfnHf3qWARSurQunDcKCFA_7t2FxlDY82Jaq4X0KeE"; 
    
    // URL Corregida según tu correo (dniruc en lugar de api)
    const url = `https://dniruc.apisperu.com/api/v1/ruc/${numeroDocumento}?token=${token}`;

    try {
      const res = await fetch(url);

      if (!res.ok) throw new Error("RUC no encontrado");

      const respuesta = await res.json();
      console.log("Datos recibidos de APISPerú:", respuesta);
      
      // APISPerú devuelve directamente razonSocial y direccion
      if (respuesta.success !== false) {
        setNombreCliente(respuesta.razonSocial || '');
        setDireccionCliente(respuesta.direccion || '');
      }
    } catch (error) {
      console.error("Error al consultar RUC:", error.message);
    }
  };

  const procesarVenta = () => {
    if (carrito.length === 0) return;
    
    // --- VALIDACIONES ESTRICTAS DE DNI Y RUC ---
    if (tipoDocumento === 'Factura') {
        if (!documentoCliente || documentoCliente.length !== 11) return alert("⚠️ El RUC debe tener exactamente 11 números.");
        if (!nombreCliente || !direccionCliente) return alert("⚠️ Razón Social y Dirección son obligatorios para Factura.");
    }
    if (tipoDocumento === 'Boleta') {
        if (totalGeneral >= 700 && (!documentoCliente || !nombreCliente)) {
            return alert("⚠️ Por ley (SUNAT), boletas mayores a S/ 700 obligan a registrar DNI y Nombre.");
        }
        if (documentoCliente && documentoCliente.length !== 8) {
            return alert("⚠️ El DNI debe tener exactamente 8 números.");
        }
    }

    const token = localStorage.getItem('token_myphone');
    
    const datosVenta = {
      total: totalGeneral, tipoDocumento, tipoPago, carrito,
      cliente_documento: documentoCliente || null, cliente_nombre: nombreCliente || null, cliente_direccion: direccionCliente || null
    };

    fetch(`${API_URL}/ventas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(datosVenta)
    })
    .then(async res => { 
        if (!res.ok) {
            const data = await res.json();
            // Atrapamos el detalle crudo de Nubefact (data.detalles)
            throw new Error(data.detalles || data.error || "Error crítico en el servidor.");
        }
        return res.json(); 
    })
    .then(data => {
      setTicketData({
        id: data.venta_id,
        fecha: new Date().toLocaleString('es-PE'),
        tipoDocumento, tipoPago, cliente_documento: documentoCliente, cliente_nombre: nombreCliente, cliente_direccion: direccionCliente,
        carrito: [...carrito], subTotal, igv, totalGeneral
      });
      setMostrarTicket(true); 
      
      const serviciosCobrados = carrito.filter(item => item.es_servicio);
      serviciosCobrados.forEach(servicio => {
        fetch(`${API_URL}/servicios/${servicio.servicio_db_id}/estado`, {
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${token}` }
        }).catch(err => {
            console.error("Error al actualizar estado:", err);
            alert("⚠️ Venta completada, pero hubo un error al cambiar el estado en el Taller. Actualícelo manualmente.");
        });
      });
    })
    .catch(err => { 
        console.error(err); 
        // Mostramos el error gigante en la pantalla del cajero
        alert(`🛑 RECHAZADO POR SUNAT:\n\n${err.message}\n\nPor favor, verifica los datos del cliente e inténtalo de nuevo.`); 
    });
  };

  const finalizarYLimpiar = () => {
    setCarrito([]); setTipoDocumento('Boleta'); setTipoPago('Efectivo');
    setDocumentoCliente(''); setNombreCliente(''); setDireccionCliente('');
    setMostrarTicket(false); setTicketData(null);
  };

  const manejarCambioDocumento = (e) => {
    const nuevoTipo = e.target.value;
    setTipoDocumento(nuevoTipo);
    if (nuevoTipo === 'Ticket Simple') { setDocumentoCliente(''); setNombreCliente(''); setDireccionCliente(''); }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 w-full animate-fade-in relative">
      
      {/* COLUMNA IZQUIERDA */}
      <div className="flex-1 bg-white rounded-2xl shadow-xl border border-zinc-200 overflow-hidden flex flex-col">
        <div className="p-6 border-b border-zinc-200 bg-zinc-50">
          <div className="flex justify-between items-end gap-4 flex-wrap">
            <div className="flex-1 min-w-[250px] relative">
              <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wide flex items-center gap-2 mb-2"><span>🔍</span> Buscar Producto</label>
              <form onSubmit={realizarBusqueda} className="relative">
                <input type="text" autoFocus value={busqueda} onChange={manejarCambioBusqueda} onBlur={() => setTimeout(() => setMostrarSugerencias(false), 200)} onFocus={() => { if(sugerencias.length > 0) setMostrarSugerencias(true) }} placeholder="Escanea o escribe el nombre/código del producto..." className="w-full p-3.5 bg-white border border-zinc-300 rounded-xl focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none text-black font-medium transition-all shadow-sm"/>
                <button type="submit" className="hidden">Buscar</button> 
              </form>

              {mostrarSugerencias && sugerencias.length > 0 && (
                <ul className="absolute z-20 w-full mt-2 bg-white border border-zinc-200 shadow-2xl max-h-60 overflow-y-auto rounded-xl divide-y divide-zinc-100">
                  {sugerencias.map(prod => (
                    <li key={prod.id} onMouseDown={(e) => { e.preventDefault(); seleccionarSugerencia(prod); }} className="p-4 hover:bg-yellow-50 hover:text-black cursor-pointer flex justify-between items-center transition-colors group">
                      <div className="flex flex-col"><span className="font-bold text-sm text-zinc-800 group-hover:text-black">{prod.nombre}</span><div className="flex items-center gap-2"><span className="text-xs text-yellow-600 font-bold tracking-wide">S/ {parseFloat(prod.precio_venta).toFixed(2)}</span><span className="text-[10px] text-zinc-400">| Stock: {prod.stock}</span></div></div>
                      <span className="text-xs text-zinc-400 font-mono bg-zinc-100 px-2 py-1 rounded-md">{prod.codigo_barras}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="hidden sm:block text-right"><p className="text-zinc-500 text-sm font-bold uppercase tracking-widest mb-1">Total a cobrar</p><p className="text-4xl font-black text-black">S/ {totalGeneral.toFixed(2)}</p></div>
          </div>
        </div>

        <div className="overflow-x-auto flex-1 min-h-[300px]">
          <table className="w-full text-left border-collapse whitespace-nowrap min-w-max">
            <thead>
              <tr className="bg-black text-yellow-500 text-[10px] font-bold uppercase tracking-widest border-b-2 border-yellow-500">
                <th className="p-4 px-6">Código</th><th className="p-4 px-6">Producto</th><th className="p-4 px-6 text-center">Cant.</th><th className="p-4 px-6 text-right">Precio Un.</th><th className="p-4 px-4 text-center">Desc. (S/)</th><th className="p-4 px-6 text-right">Subtotal</th><th className="p-4 px-6 text-center">Opciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {carrito.length === 0 ? (
                <tr><td colSpan="7" className="p-12 text-center text-zinc-400 font-medium">🛒 El carrito está vacío. Escanee o busque un producto para comenzar.</td></tr>
              ) : (
                carrito.map(item => (
                  <tr key={item.id} className="hover:bg-zinc-50 transition-colors">
                    <td className="p-4 px-6 text-zinc-500 font-mono text-sm">{item.codigo}</td>
                    <td className="p-4 px-6 text-black font-bold">{item.nombre}</td>
                    <td className="p-4 px-6">
                      <div className="flex items-center justify-center gap-2 bg-white border border-zinc-200 rounded-lg p-1 w-max mx-auto shadow-sm">
                        <button onClick={() => modificarCantidad(item.id, -1)} className="w-8 h-8 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-600 font-bold flex items-center justify-center transition-colors">-</button>
                        <span className="w-8 text-center font-black text-black">{item.cantidad}</span>
                        <button onClick={() => modificarCantidad(item.id, 1)} className="w-8 h-8 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-600 font-bold flex items-center justify-center transition-colors">+</button>
                      </div>
                    </td>
                    <td className="p-4 px-6 text-right text-zinc-500 font-medium">S/ {parseFloat(item.precio).toFixed(2)}</td>
                    <td className="p-4 px-4 text-center">
                      <input type="number" min="0" step="0.50" value={item.descuento === 0 ? '' : item.descuento} onChange={(e) => actualizarDescuento(item.id, e.target.value)} placeholder="0.00" className="w-20 bg-zinc-100 border border-zinc-300 text-black text-center font-bold rounded-lg py-2 px-2 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all"/>
                    </td>
                    <td className="p-4 px-6 text-right text-black font-black">S/ {((item.precio * item.cantidad) - (item.descuento || 0)).toFixed(2)}</td>
                    <td className="p-4 px-6 text-center"><button onClick={() => eliminarDelCarrito(item.id)} className="bg-red-50 hover:bg-red-500 hover:text-white text-red-500 p-2.5 rounded-lg transition-colors shadow-sm border border-red-100 hover:border-red-500" title="Quitar producto">🗑️</button></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* COLUMNA DERECHA */}
      <div className="w-full lg:w-[350px] bg-black rounded-2xl shadow-xl border-t-4 border-yellow-500 p-6 flex flex-col gap-6 shrink-0 h-fit sticky top-6">
        <div className="text-center pb-6 border-b border-zinc-800">
          <p className="text-yellow-500 text-[10px] font-bold tracking-[0.3em] uppercase mb-2">Total a Pagar</p>
          <h2 className="text-5xl font-black text-white tracking-tighter">S/ {totalGeneral.toFixed(2)}</h2>
        </div>
        <div className="space-y-4">
          <div>
            <label className="text-xs font-bold text-zinc-400 uppercase tracking-wide">📄 Documento</label>
            <select value={tipoDocumento} onChange={manejarCambioDocumento} className="w-full mt-1.5 p-3.5 bg-zinc-900 border border-zinc-800 text-white rounded-xl focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all cursor-pointer font-medium appearance-none"><option>Boleta</option><option>Factura</option><option>Ticket Simple</option></select>
          </div>
          <div>
            <label className="text-xs font-bold text-zinc-400 uppercase tracking-wide">💵 Método de Pago</label>
            <select value={tipoPago} onChange={e => setTipoPago(e.target.value)} className="w-full mt-1.5 p-3.5 bg-zinc-900 border border-zinc-800 text-white rounded-xl focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all cursor-pointer font-medium appearance-none">
              <option value="Efectivo">Efectivo</option>
              <option value="Yape">Yape / Plin</option>
              <option value="Tarjeta">Tarjeta Crédito/Débito</option>
            </select>
          </div>
        </div>

        {tipoDocumento !== 'Ticket Simple' && (
          <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-3 animate-fade-in">
            <div className="flex justify-between items-center mb-1">
               <h4 className="text-yellow-500 text-xs font-bold uppercase tracking-wider">Datos del Cliente</h4>
               {tipoDocumento === 'Boleta' && totalGeneral < 700 && <span className="text-[9px] bg-zinc-800 text-zinc-400 px-2 py-0.5 rounded">Opcional</span>}
               {tipoDocumento === 'Boleta' && totalGeneral >= 700 && <span className="text-[9px] bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded">Obligatorio (Ley)</span>}
               {tipoDocumento === 'Factura' && <span className="text-[9px] bg-red-500/20 text-red-400 border border-red-500/30 px-2 py-0.5 rounded">Obligatorio</span>}
            </div>
            <div>
              <input 
              type="text" 
              value={documentoCliente} 
              onChange={manejarInputDocumento} 
              placeholder={tipoDocumento === 'Factura' ? "Número de RUC (11 dígitos) *" : "DNI del Cliente (8 dígitos)"} 
              className="w-full p-2.5 bg-black border border-zinc-700 text-white text-sm rounded-lg focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all"
             />
          </div>            
              
            <div><input type="text" value={nombreCliente} onChange={e => setNombreCliente(e.target.value)} placeholder={tipoDocumento === 'Factura' ? "Razón Social *" : "Nombre Completo"} className="w-full p-2.5 bg-black border border-zinc-700 text-white text-sm rounded-lg focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all"/></div>
            {tipoDocumento === 'Factura' && (
              <div><input type="text" value={direccionCliente} onChange={e => setDireccionCliente(e.target.value)} placeholder="Dirección Fiscal *" className="w-full p-2.5 bg-black border border-zinc-700 text-white text-sm rounded-lg focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all"/></div>
            )}
          </div>
        )}

        <div className="bg-zinc-900 rounded-xl p-4 space-y-2 border border-zinc-800">
          <div className="flex justify-between text-zinc-400 text-sm font-medium"><span>Subtotal:</span><span>S/ {subTotal.toFixed(2)}</span></div>
          <div className="flex justify-between text-zinc-400 text-sm font-medium"><span>IGV (18%):</span><span>S/ {igv.toFixed(2)}</span></div>
          <div className="w-full h-px bg-zinc-800 my-2"></div>
          <div className="flex justify-between text-white font-black text-lg"><span>TOTAL:</span><span className="text-yellow-500">S/ {totalGeneral.toFixed(2)}</span></div>
        </div>

        <div className="space-y-3 pt-2">
          <button onClick={procesarVenta} disabled={carrito.length === 0} className={`w-full font-black uppercase tracking-widest py-4 rounded-xl transition-all shadow-lg flex justify-center items-center gap-2 ${carrito.length > 0 ? 'bg-yellow-500 hover:bg-yellow-400 text-black shadow-yellow-500/20' : 'bg-zinc-800 text-zinc-600 cursor-not-allowed'}`}><span>💰</span> Realizar Venta</button>
          <button onClick={vaciarCarrito} disabled={carrito.length === 0} className={`w-full bg-transparent border-2 border-zinc-800 font-bold uppercase tracking-widest py-3 rounded-xl transition-all ${carrito.length > 0 ? 'text-zinc-400 hover:text-red-500 hover:border-red-500 hover:bg-red-500/10' : 'text-zinc-700 cursor-not-allowed'}`}>Vaciar Lista</button>
        </div>
      </div>

      {/* ========================================== */}
      {/* MODAL: VISTA PREVIA DEL TICKET (Legal) */}
      {/* ========================================== */}
      {mostrarTicket && ticketData && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex justify-center items-center p-4">
          <div className="bg-zinc-100 p-6 md:p-8 rounded-2xl shadow-2xl flex flex-col items-center gap-6 w-full max-w-sm animate-fade-in">
            
            <div className="w-full flex justify-between items-center mb-2">
              <h3 className="font-black text-black uppercase tracking-widest text-sm flex items-center gap-2">
                <span className="text-green-500 text-xl">✅</span> Venta Exitosa
              </h3>
            </div>

            <div className="p-4 md:p-6 bg-zinc-200 flex justify-center items-start max-h-[60vh] overflow-y-auto w-full rounded-lg border border-zinc-300">
              <div ref={ticketRef} className="bg-white p-6 shadow-sm font-mono text-black text-[12px] leading-tight" style={{ width: '80mm', minHeight: '100mm' }}>
                
                {/* 1. Cabecera de la Tienda con LOGO */}
                <div className="text-center mb-4 border-b border-dashed border-black pb-4 flex flex-col items-center">
                  
                  {/*LOGO */}
                  <img 
                    src={logoTicket} 
                    alt="Logo My Phone" 
                    className="w-48 mb-3 object-contain" 
                    style={{ filter: 'grayscale(100%) contrast(1.2)' }} 
                  />
                  
                  <p className="font-bold">V&L DIGITAL</p>
                  <p>RUC: 20613712438</p>
                  <p>Jr. Dos de Mayo N°698</p>
                  <p>Cajamarca, Cajamarca, Perú</p>
                  <p>Teléf: 936 569 601</p>
                </div>

                <div className="text-center mb-4 border-b border-dashed border-black pb-4 uppercase">
                  <h2 className="font-bold text-lg mb-1">
                    {ticketData.tipoDocumento === 'Ticket Simple' ? 'TICKET DE VENTA' : `${ticketData.tipoDocumento.toUpperCase()} ELECTRÓNICA`}
                    </h2>

                  <p className="text-sm font-bold">
                    N° {ticketData.tipoDocumento === 'Factura' ? 'F001' : ticketData.tipoDocumento === 'Boleta' ? 'B001' : 'T001'}-
                    {String(ticketData.id).padStart(6, '0')}
                  </p>
                </div>

                <div className="mb-4 text-[11px] space-y-1 border-b border-dashed border-black pb-4 uppercase">
                  <p><b>Fecha de Emisión:</b> {ticketData.fecha}</p>
                  <p><b>Moneda:</b> SOLES (PEN)</p>
                  <p><b>Cajero:</b> {nombreCajero || 'Caja Principal'}</p>
                  
                  <div className="mt-2 pt-2 border-t border-dotted border-zinc-400">
                    {ticketData.tipoDocumento === 'Factura' ? (
                      <>
                        <p><b>RUC:</b> {ticketData.cliente_documento}</p>
                        <p><b>RAZÓN SOCIAL:</b> {ticketData.cliente_nombre}</p>
                        <p><b>DIRECCIÓN FISCAL:</b> {ticketData.cliente_direccion}</p>
                      </>
                    ) : (
                      <>
                        <p><b>CLIENTE:</b> {ticketData.cliente_nombre || 'PÚBLICO EN GENERAL'}</p>
                        <p><b>DNI/CE:</b> {ticketData.cliente_documento || '00000000'}</p>
                        {ticketData.cliente_direccion && <p><b>DIRECCIÓN:</b> {ticketData.cliente_direccion}</p>}
                      </>
                    )}
                  </div>
                </div>

                <table className="w-full text-left mb-4 text-[11px]">
                  <thead>
                    <tr className="border-b border-black">
                      <th className="pb-1 w-8">Cant</th>
                      <th className="pb-1 text-left">Descripción</th>
                      <th className="pb-1 text-right w-12">P.Unit</th>
                      <th className="pb-1 text-right w-12">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ticketData.carrito.map((item, idx) => {
                      const precioOriginal = parseFloat(item.precio);
                      const subtotalReal = (item.precio * item.cantidad) - (item.descuento || 0);
                      
                      return (
                        <tr key={idx} className="align-top">
                          <td className="py-1">{item.cantidad}</td>
                          <td className="py-1 pr-1 leading-tight">
                            {item.nombre}
                            {item.descuento > 0 && (
                              <div className="text-[9px] mt-0.5 font-bold uppercase">
                                ↳ Dcto: -S/ {parseFloat(item.descuento).toFixed(2)}
                              </div>
                            )}
                          </td>
                          <td className="py-1 text-right">{precioOriginal.toFixed(2)}</td>
                          <td className="py-1 text-right">{subtotalReal.toFixed(2)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>

                <div className="border-t border-dashed border-black pt-2 mb-2">
                  {ticketData.tipoDocumento !== 'Ticket Simple' && (
                    <>
                      <div className="flex justify-between text-[11px]">
                        <span>Op. Gravada:</span>
                        <span>S/ {ticketData.subTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span>I.G.V. (18%):</span>
                        <span>S/ {ticketData.igv.toFixed(2)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between font-bold text-sm mt-1 border-t border-black pt-1">
                    <span>IMPORTE TOTAL:</span>
                    <span>S/ {ticketData.totalGeneral.toFixed(2)}</span>
                  </div>
                  
                  <div className="mt-2 text-[10px] uppercase font-bold border-b border-dashed border-black pb-2">
                    SON: {numeroALetras(ticketData.totalGeneral)} SOLES.
                  </div>

                  <div className="flex justify-between text-[11px] mt-2">
                    <span>Forma de Pago:</span>
                    <span className="uppercase">{ticketData.tipoPago}</span>
                  </div>
                </div>

                <div className="text-center text-[10px] mt-6">
                  {ticketData.tipoDocumento !== 'Ticket Simple' && (
                    <>
                      {/* CONDICIÓN DE PAGO OBLIGATORIA (SUNAT) */}
                      <p className="mb-2 font-bold uppercase">Condición de Pago: CONTADO</p>
                      
                      <div className="mx-auto mb-2 flex justify-center">
                        <QRCodeSVG 
                          /* EL FORMATO ESTRICTO DE SUNAT PARA CÓDIGOS QR */
                          value={`20613712438|${ticketData.tipoDocumento === 'Factura' ? '01' : '03'}|${ticketData.tipoDocumento === 'Factura' ? 'F001' : 'B001'}|${ticketData.id}|${ticketData.igv.toFixed(2)}|${ticketData.totalGeneral.toFixed(2)}|${ticketData.fecha.split(',')[0].replace(/\//g, '-')}|${ticketData.tipoDocumento === 'Factura' ? '6' : '1'}|${ticketData.cliente_documento || '00000000'}`} 
                          size={90} 
                          level="M"
                        />
                      </div>
                      <p className="uppercase font-bold mb-1">Representación Impresa de la {ticketData.tipoDocumento} Electrónica.</p>
                      <p>Consulte su documento en www.sunat.gob.pe</p>
                    </>
                  )}
                  <p className="mt-4 font-bold">¡Gracias por su compra!</p>
                  <p>Todo equipo en reparación tiene</p>
                  <p>una garantía de 30 días.</p>
                </div>
              </div>
            </div>

            <div className="flex gap-3 w-full">
              <button onClick={() => handlePrint()} className="flex-1 bg-yellow-500 hover:bg-yellow-400 text-black font-black uppercase tracking-widest py-3 rounded-xl transition-all shadow-md flex justify-center items-center gap-2">
                <span>🖨️</span> Imprimir
              </button>
              <button onClick={finalizarYLimpiar} className="flex-1 bg-black hover:bg-zinc-800 text-white font-black uppercase tracking-widest py-3 rounded-xl transition-all shadow-md">
                Nueva Venta
              </button>
            </div>

          </div>
        </div>
      )}
    </div>
  );
}

export default PuntoVenta;