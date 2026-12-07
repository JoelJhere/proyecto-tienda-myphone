import { useState, useEffect, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { QRCodeSVG } from "qrcode.react";
import logoTicket from '../assets/logo-ticket.png';
import * as XLSX from 'xlsx';

// --- TRADUCTOR DE NÚMEROS A LETRAS (Soles Peruanos) ---
const numeroALetras = (monto) => {
  let numero = Math.floor(monto);
  let centavos = Math.round((monto - numero) * 100);
  let strCentavos = centavos.toString().padStart(2, '0');

  if (numero === 0) return `CERO Y ${strCentavos}/100`;

  const unidades = (num) => {
    switch(num) {
      case 1: return 'UN'; case 2: return 'DOS'; case 3: return 'TRES'; case 4: return 'CUATRO'; case 5: return 'CINCO';
      case 6: return 'SEIS'; case 7: return 'SIETE'; case 8: return 'OCHO'; case 9: return 'NUEVE'; default: return '';
    }
  };

  const decenas = (num) => {
    let decena = Math.floor(num/10); let unidad = num - (decena*10);
    switch(decena) {
      case 1:
        switch(unidad) {
          case 0: return 'DIEZ'; case 1: return 'ONCE'; case 2: return 'DOCE'; case 3: return 'TRECE'; case 4: return 'CATORCE'; case 5: return 'QUINCE'; default: return 'DIECI' + unidades(unidad);
        }
      case 2: return unidad === 0 ? 'VEINTE' : 'VEINTI' + unidades(unidad);
      case 3: return unidad === 0 ? 'TREINTA' : 'TREINTA Y ' + unidades(unidad);
      case 4: return unidad === 0 ? 'CUARENTA' : 'CUARENTA Y ' + unidades(unidad);
      case 5: return unidad === 0 ? 'CINCUENTA' : 'CINCUENTA Y ' + unidades(unidad);
      case 6: return unidad === 0 ? 'SESENTA' : 'SESENTA Y ' + unidades(unidad);
      case 7: return unidad === 0 ? 'SETENTA' : 'SETENTA Y ' + unidades(unidad);
      case 8: return unidad === 0 ? 'OCHENTA' : 'OCHENTA Y ' + unidades(unidad);
      case 9: return unidad === 0 ? 'NOVENTA' : 'NOVENTA Y ' + unidades(unidad);
      case 0: return unidades(unidad);
    }
  };

  const centenas = (num) => {
    let centena = Math.floor(num / 100); let decena = num - (centena * 100);
    switch(centena) {
      case 1: return decena > 0 ? 'CIENTO ' + decenas(decena) : 'CIEN';
      case 2: return 'DOSCIENTOS ' + decenas(decena);
      case 3: return 'TRESCIENTOS ' + decenas(decena);
      case 4: return 'CUATROCIENTOS ' + decenas(decena);
      case 5: return 'QUINIENTOS ' + decenas(decena);
      case 6: return 'SEISCIENTOS ' + decenas(decena);
      case 7: return 'SETECIENTOS ' + decenas(decena);
      case 8: return 'OCHOCIENTOS ' + decenas(decena);
      case 9: return 'NOVECIENTOS ' + decenas(decena);
      default: return decenas(decena);
    }
  };

  const miles = (num) => {
    let cientos = Math.floor(num / 1000); let resto = num - (cientos * 1000);
    let strMiles = '';
    if (cientos > 0) strMiles = cientos === 1 ? 'MIL' : centenas(cientos) + ' MIL';
    let strCentenas = centenas(resto);
    return strMiles === '' ? strCentenas : (strMiles + ' ' + strCentenas).trim();
  };

  return `${miles(numero)} Y ${strCentavos}/100 SOLES`;
};

function HistorialVentas() {
  const [ventas, setVentas] = useState([]);
  const [cargando, setCargando] = useState(true);

  const [filtroTipo, setFiltroTipo] = useState('Todas'); 
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');

  // --- ESTADOS PARA EL MODAL DE IMPRESIÓN ---
  const [modalAbierto, setModalAbierto] = useState(false);
  const [ventaSeleccionada, setVentaSeleccionada] = useState(null);
  const [detalleTicket, setDetalleTicket] = useState([]);
  const ticketRef = useRef(null); 

  // CORRECCIÓN 1: Unificamos la URL para producción
  const API_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:3000/api`;

  useEffect(() => {
    const cargarHistorial = () => {
      const token = localStorage.getItem('token_myphone');

      fetch(`${API_URL}/ventas`, {
        headers: { 'Authorization': `Bearer ${token}` }
      })
      .then(async res => {
        if (!res.ok) throw new Error("No autorizado o error de servidor");
        return res.json();
      })
      .then(data => {
        setVentas(data);
        setCargando(false);
      })
      .catch(err => {
        console.error(err);
        setCargando(false);
      });
    };

    cargarHistorial();
  }, [API_URL]); // Añadido API_URL como dependencia

  // --- LÓGICA DEL FILTRO ---
  const ventasFiltradas = ventas.filter(venta => {
    // 1. Filtro por Fecha (Comparación limpia de Strings ISO)
    let cumpleFecha = true;
    const fechaVentaISO = venta.fecha_venta.split('T')[0];

    if (fechaInicio && fechaFin) {
      cumpleFecha = fechaVentaISO >= fechaInicio && fechaVentaISO <= fechaFin;
    } else if (fechaInicio) {
      cumpleFecha = fechaVentaISO >= fechaInicio;
    } else if (fechaFin) {
      cumpleFecha = fechaVentaISO <= fechaFin;
    }

    // 2. Filtro por Tipo de Venta
    let cumpleTipo = true;
    const nProd = Number(venta.cant_productos || 0);
    const nServ = Number(venta.cant_servicios || 0);

    const soloProductos = nProd > 0 && nServ === 0;
    const soloServicios = nServ > 0 && nProd === 0;
    const esMixta = nProd > 0 && nServ > 0;

    if (filtroTipo === 'Productos') cumpleTipo = soloProductos;
    if (filtroTipo === 'Servicios') cumpleTipo = soloServicios;
    if (filtroTipo === 'Mixtas') cumpleTipo = esMixta;

    return cumpleFecha && cumpleTipo;
  });

  const totalDineroFiltrado = ventasFiltradas.reduce((suma, v) => suma + parseFloat(v.total), 0);

  // --- EXPORTAR A EXCEL ---
  const exportarAExcel = () => {
    if (ventasFiltradas.length === 0) {
      return alert("⚠️ No hay datos para exportar con los filtros actuales.");
    }

    const datosExcel = ventasFiltradas.map(venta => {
      let tipoVenta = 'Desconocido';
      const nProd = Number(venta.cant_productos || 0);
      const nServ = Number(venta.cant_servicios || 0);
      
      if (nProd > 0 && nServ === 0) tipoVenta = 'Solo Productos';
      if (nServ > 0 && nProd === 0) tipoVenta = 'Solo Servicios';
      if (nProd > 0 && nServ > 0) tipoVenta = 'Venta Mixta';

      return {
        'N° Ticket': `#${venta.id.toString().padStart(6, '0')}`,
        'Fecha': new Date(venta.fecha_venta).toLocaleDateString('es-PE'),
        'Hora': new Date(venta.fecha_venta).toLocaleTimeString('es-PE'),
        'Cajero': venta.cajero_nombre || 'Caja Principal', // <--- NUEVA COLUMNA
        'Documento': venta.tipo_comprobante,
        'Cliente / RUC / DNI': venta.cliente_nombre ? `${venta.cliente_nombre} (${venta.cliente_documento || 'S/N'})` : 'Público en General',
        'Método de Pago': venta.metodo_pago,
        'Tipo de Ingreso': tipoVenta,
        'Total (S/)': parseFloat(venta.total).toFixed(2)
      };
    });

    const hoja = XLSX.utils.json_to_sheet(datosExcel);
    const libro = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(libro, hoja, "Reporte_Contable");

    hoja['!cols'] = [{ wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 15 }, { wch: 35 }, { wch: 15 }, { wch: 18 }, { wch: 12 }];

    const fechaArchivo = new Date().toISOString().split('T')[0];
    XLSX.writeFile(libro, `Reporte_MyPhone_${fechaArchivo}.xlsx`);
  };

  const formatearFecha = (fechaISO) => {
    const fecha = new Date(fechaISO);
    return fecha.toLocaleDateString('es-PE', { 
      day: '2-digit', month: 'short', year: 'numeric', 
      hour: '2-digit', minute: '2-digit' 
    });
  };

  // --- VER TICKET (Con manejo de errores corregido) ---
  const verTicket = (venta) => {
    setVentaSeleccionada(venta);
    setModalAbierto(true);
    setDetalleTicket([]); 

    const token = localStorage.getItem('token_myphone');

    fetch(`${API_URL}/ventas/${venta.id}/detalle`, {
      headers: { 'Authorization': `Bearer ${token}` }
    })
    .then(async res => {
        if(!res.ok) throw new Error("Error al obtener detalles");
        return res.json();
    })
    .then(data => setDetalleTicket(data))
    .catch(err => {
        console.error(err);
        alert("❌ No se pudo cargar el detalle del ticket.");
        setModalAbierto(false);
    });
  };

  const imprimirTicket = useReactToPrint({
    contentRef: ticketRef,
    documentTitle: `Ticket_MyPhone_${ventaSeleccionada?.id}`,
  });

  return (
    <div className="w-full animate-fade-in">
      <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 overflow-hidden">
        
        {/* CABECERA Y FILTROS */}
        <div className="p-6 border-b border-zinc-200 bg-zinc-50 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-xl font-black text-black uppercase tracking-wider flex items-center gap-2">
                <span>📜</span> Registro de Transacciones
              </h2>
              <p className="text-zinc-500 text-sm mt-1">Filtra y exporta tus ventas para contabilidad</p>
            </div>
            
            <div className="bg-black border-2 border-yellow-500 px-6 py-3 rounded-xl flex items-center gap-4 shadow-lg">
              <div>
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Total en Pantalla</p>
                <p className="text-2xl font-black text-yellow-500">S/ {totalDineroFiltrado.toFixed(2)}</p>
              </div>
              <div className="border-l border-zinc-700 pl-4">
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Operaciones</p>
                <p className="text-xl font-black text-white text-center">{ventasFiltradas.length}</p>
              </div>
            <button 
              onClick={exportarAExcel}
              className="bg-green-600 hover:bg-green-500 text-white font-black px-6 py-3 rounded-xl shadow-lg border-b-4 border-green-800 active:border-b-0 active:translate-y-1 transition-all flex items-center gap-2 h-fit self-center md:self-auto"
              title="Descargar reporte para contabilidad"
            >
              <span className="text-xl">📊</span> Exportar a Excel
            </button>
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-4 bg-white p-4 rounded-xl border border-zinc-200 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-zinc-500">📅 Rango:</span>
              <input 
                type="date" 
                value={fechaInicio} 
                onChange={(e) => setFechaInicio(e.target.value)} 
                className="p-2 border border-zinc-300 rounded-lg text-sm outline-none focus:border-yellow-500"
              />
              <span className="text-zinc-400">al</span>
              <input 
                type="date" 
                value={fechaFin} 
                onChange={(e) => setFechaFin(e.target.value)} 
                className="p-2 border border-zinc-300 rounded-lg text-sm outline-none focus:border-yellow-500"
              />
              {(fechaInicio || fechaFin) && (
                <button onClick={() => {setFechaInicio(''); setFechaFin('');}} className="text-red-500 hover:text-red-700 text-sm font-bold ml-1">✖ Limpiar</button>
              )}
            </div>

            <div className="flex bg-zinc-100 rounded-lg p-1 border border-zinc-200 ml-auto w-full md:w-auto">
              {['Todas', 'Productos', 'Servicios', 'Mixtas'].map(tipo => (
                <button 
                  key={tipo}
                  onClick={() => setFiltroTipo(tipo)}
                  className={`flex-1 md:flex-none px-4 py-1.5 text-sm font-bold rounded-md transition-all ${filtroTipo === tipo ? 'bg-black text-yellow-500 shadow-sm' : 'text-zinc-500 hover:text-black'}`}
                >
                  {tipo}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* TABLA DE HISTORIAL */}
        <div className="overflow-x-auto min-h-[400px]">
          {cargando ? (
            <div className="p-12 text-center text-zinc-500 font-medium animate-pulse">
              Cargando registros...
            </div>
          ) : (
            <table className="w-full text-left border-collapse whitespace-nowrap min-w-max">
              <thead>
                <tr className="bg-black text-yellow-500 text-[10px] font-bold uppercase tracking-widest border-b-2 border-yellow-500">
                  <th className="p-4 px-6 text-center">N° Ticket</th>
                  <th className="p-4 px-6">Fecha y Hora</th>
                  <th className="p-4 px-6">Documento</th>
                  <th className="p-4 px-6">Método de Pago</th>
                  <th className="p-4 px-6 text-right">Total Venta</th>
                  <th className="p-4 px-6 text-center">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {ventasFiltradas.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-12 text-center text-zinc-400 font-medium">
                      No hay ventas que coincidan con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  ventasFiltradas.map(venta => (
                    <tr key={venta.id} className="hover:bg-zinc-50 transition-colors">
                      <td className="p-4 px-6 text-center font-mono font-bold text-zinc-400">
                        #{venta.id.toString().padStart(6, '0')}
                      </td>
                      <td className="p-4 px-6 text-zinc-600 font-medium capitalize">
                        {formatearFecha(venta.fecha_venta)}
                      </td>
                      <td className="p-4 px-6">
                        <span className="bg-zinc-100 text-zinc-600 px-3 py-1 rounded-md text-xs font-bold border border-zinc-200">
                          {venta.tipo_comprobante}
                        </span>
                      </td>
                      <td className="p-4 px-6 text-black font-semibold">
                        {venta.metodo_pago}
                      </td>
                      <td className="p-4 px-6 text-right text-black font-black text-lg">
                        S/ {parseFloat(venta.total).toFixed(2)}
                      </td>
                      <td className="p-4 px-6 text-center">
                        <button onClick={() => verTicket(venta)} className="bg-zinc-100 hover:bg-yellow-500 hover:text-black text-zinc-600 p-2 rounded-lg transition-colors shadow-sm border border-zinc-200 hover:border-yellow-500" title="Ver Ticket">                           👁️
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {modalAbierto && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-zinc-100 rounded-2xl shadow-2xl overflow-hidden max-w-[400px] w-full border border-zinc-300">
            
            <div className="bg-black p-4 flex justify-between items-center border-b-2 border-yellow-500">
              <h3 className="text-yellow-500 font-bold uppercase tracking-widest text-sm flex items-center gap-2">
                <span>🖨️</span> Vista Previa de Impresión
              </h3>
              <button onClick={() => setModalAbierto(false)} className="text-zinc-400 hover:text-white transition-colors">
                ✖
              </button>
            </div>
            
            <div className="p-8 bg-zinc-200 flex justify-center items-start max-h-[60vh] overflow-y-auto">
              
              <div ref={ticketRef} className="bg-white p-6 shadow-sm font-mono text-black text-[12px] leading-tight h-max" style={{ width: '80mm', minHeight: '100mm' }}>
                
                <div className="text-center mb-4 border-b border-dashed border-black pb-4 flex flex-col items-center">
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
                    {ventaSeleccionada?.tipo_comprobante === 'Ticket Simple' ? 'TICKET DE VENTA' : `${ventaSeleccionada?.tipo_comprobante?.toUpperCase()} ELECTRÓNICA`}
                  </h2>
                  <p className="text-sm font-bold">
                    N° {ventaSeleccionada?.tipo_comprobante === 'Factura' ? 'F001' : ventaSeleccionada?.tipo_comprobante === 'Boleta' ? 'B001' : 'T001'}-{ventaSeleccionada?.id?.toString().padStart(6, '0')}
                  </p>
                </div>

                <div className="mb-4 text-[11px] space-y-1 border-b border-dashed border-black pb-4 uppercase">
                  <p><b>Fecha de Emisión:</b> {new Date(ventaSeleccionada?.fecha_venta).toLocaleDateString('es-PE')} {new Date(ventaSeleccionada?.fecha_venta).toLocaleTimeString('es-PE')}</p>
                  <p><b>Moneda:</b> SOLES (PEN)</p>
                  <p><b>Cajero:</b> {ventaSeleccionada?.cajero_nombre || 'Caja Principal'}</p>                  
                  <div className="mt-2 pt-2 border-t border-dotted border-zinc-400">
                    {ventaSeleccionada?.tipo_comprobante === 'Factura' ? (
                      <>
                        <p><b>RUC:</b> {ventaSeleccionada?.cliente_documento}</p>
                        <p><b>RAZÓN SOCIAL:</b> {ventaSeleccionada?.cliente_nombre}</p>
                        <p><b>DIRECCIÓN FISCAL:</b> {ventaSeleccionada?.cliente_direccion}</p>
                      </>
                    ) : (
                      <>
                        <p><b>CLIENTE:</b> {ventaSeleccionada?.cliente_nombre || 'PÚBLICO EN GENERAL'}</p>
                        <p><b>DNI/CE:</b> {ventaSeleccionada?.cliente_documento || '00000000'}</p>
                        {ventaSeleccionada?.cliente_direccion && <p><b>DIRECCIÓN:</b> {ventaSeleccionada.cliente_direccion}</p>}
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
                    {detalleTicket.length === 0 ? (
                      <tr><td colSpan="4" className="text-center py-2 italic text-zinc-500">Cargando detalles...</td></tr>
                    ) : (
                      detalleTicket.map((item, idx) => {
                        const precioOriginal = parseFloat(item.precio_unitario || (item.subtotal/item.cantidad));
                        const subtotalReal = parseFloat(item.subtotal);
                        const totalEsperado = precioOriginal * item.cantidad;
                        const descuentoAplicado = totalEsperado - subtotalReal;

                        return (
                          <tr key={idx} className="align-top">
                            <td className="py-1">{item.cantidad}</td>
                            <td className="py-1 pr-1 leading-tight">
                              {item.nombre_producto || item.nombre}
                              {descuentoAplicado > 0.01 && (
                                <div className="text-[9px] mt-0.5 font-bold uppercase">
                                  ↳ Dcto: -S/ {descuentoAplicado.toFixed(2)}
                                </div>
                              )}
                            </td>
                            <td className="py-1 text-right">{precioOriginal.toFixed(2)}</td>
                            <td className="py-1 text-right">{subtotalReal.toFixed(2)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>

                <div className="border-t border-dashed border-black pt-2 mb-2">
                  {ventaSeleccionada?.tipo_comprobante !== 'Ticket Simple' && (
                    <>
                      <div className="flex justify-between text-[11px]">
                        <span>Op. Gravada:</span>
                        <span>S/ {(parseFloat(ventaSeleccionada?.total) / 1.18).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-[11px]">
                        <span>I.G.V. (18%):</span>
                        <span>S/ {(parseFloat(ventaSeleccionada?.total) - (parseFloat(ventaSeleccionada?.total) / 1.18)).toFixed(2)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between font-bold text-sm mt-1 border-t border-black pt-1">
                    <span>IMPORTE TOTAL:</span>
                    <span>S/ {parseFloat(ventaSeleccionada?.total).toFixed(2)}</span>
                  </div>
                  
                  <div className="mt-2 text-[10px] uppercase font-bold border-b border-dashed border-black pb-2">
                    SON: {numeroALetras(parseFloat(ventaSeleccionada?.total || 0))}.
                  </div>

                  <div className="flex justify-between text-[11px] mt-2">
                    <span>Forma de Pago:</span>
                    <span className="uppercase">{ventaSeleccionada?.metodo_pago}</span>
                  </div>
                </div>

                <div className="text-center text-[10px] mt-6">
                  {ventaSeleccionada?.tipo_comprobante !== 'Ticket Simple' && (
                    <>
                      <p className="mb-2 font-bold uppercase">Condición de Pago: CONTADO</p>
                      <div className="mx-auto mb-2 flex justify-center">
                        <QRCodeSVG 
                          value={`20613712438|${ventaSeleccionada?.tipo_comprobante === 'Factura' ? '01' : '03'}|${ventaSeleccionada?.tipo_comprobante === 'Factura' ? 'F001' : 'B001'}|${ventaSeleccionada?.id}|${(parseFloat(ventaSeleccionada?.total) - (parseFloat(ventaSeleccionada?.total)/1.18)).toFixed(2)}|${parseFloat(ventaSeleccionada?.total).toFixed(2)}|${new Date(ventaSeleccionada?.fecha_venta).toISOString().split('T')[0]}|${ventaSeleccionada?.tipo_comprobante === 'Factura' ? '6' : '1'}|${ventaSeleccionada?.cliente_documento || '00000000'}`} 
                          size={90} 
                          level="M"
                        />
                      </div>
                      <p className="uppercase font-bold mb-1">Representación Impresa de la {ventaSeleccionada?.tipo_comprobante} Electrónica.</p>
                      <p>Consulte su documento en www.sunat.gob.pe</p>
                    </>
                  )}
                  <p className="mt-4 font-bold">¡Gracias por su compra!</p>
                  <p>Todo equipo en reparación tiene</p>
                  <p>una garantía de 30 días.</p>
                </div>
              </div>
            </div>

            <div className="p-4 bg-white border-t border-zinc-200 flex justify-end gap-3">
              <button onClick={() => setModalAbierto(false)} className="px-6 py-2 rounded-lg font-bold text-zinc-600 hover:bg-zinc-100 transition-colors">
                Cerrar
              </button>
              <button onClick={() => imprimirTicket()} className="px-6 py-2 rounded-lg font-bold bg-yellow-500 hover:bg-yellow-400 text-black shadow-lg transition-colors flex items-center gap-2">
                <span>🖨️</span> Imprimir Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default HistorialVentas;