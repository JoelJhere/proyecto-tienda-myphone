import { useState, useEffect, useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import Barcode from 'react-barcode';

function Servicios() {
  const [servicios, setServicios] = useState([]);
  const [cargando, setCargando] = useState(true);

  // Filtro de vista para el taller
  const [vistaTaller, setVistaTaller] = useState('PENDIENTE');

  // Estados del Formulario del Técnico
  const [nombreRef, setNombreRef] = useState('');
  const [equipo, setEquipo] = useState('');
  const [modelo, setModelo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState('');

  // Estados del Ticket
  const [mostrarTicket, setMostrarTicket] = useState(false);
  const [ticketData, setTicketData] = useState(null);
  
  const ticketRef = useRef(null);    // Referencia para el ticket de papel
  const etiquetaRef = useRef(null);  // Referencia para el sticker adhesivo

  const handlePrintTicket = useReactToPrint({
    contentRef: ticketRef,
    documentTitle: 'Ticket_Recepcion',
  });

  const handlePrintEtiqueta = useReactToPrint({
    contentRef: etiquetaRef,
    documentTitle: 'Etiqueta_Adhesiva',
  });

  // CORRECCIÓN 1: Usamos la URL de producción si existe, o localhost si estamos programando
  const API_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:3000/api`;

  // 1. PRIMERO declaramos la función
  const cargarServicios = () => {
    const token = localStorage.getItem('token_myphone');
    fetch(`${API_URL}/servicios`, { headers: { 'Authorization': `Bearer ${token}` } })
      .then(async res => {
        if (!res.ok) throw new Error("Error al cargar los servicios");
        return res.json();
      })
      .then(data => { setServicios(data); setCargando(false); })
      .catch(err => console.error("Error al cargar:", err)); 
  };

  // 2. DESPUÉS usamos el useEffect
  useEffect(() => {
    cargarServicios();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const registrarServicio = (e) => {
    e.preventDefault();
    if (!modelo || !descripcion || !precio) return alert("Llena los campos obligatorios");

    const token = localStorage.getItem('token_myphone');
    const nuevoServicio = { nombre_referencia: nombreRef, equipo, modelo, descripcion, precio: parseFloat(precio) };

    fetch(`${API_URL}/servicios`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
      body: JSON.stringify(nuevoServicio)
    })
    .then(async res => {
      // CORRECCIÓN 2: Atrapamos errores explícitos del backend
      if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || "Fallo interno en el servidor");
      }
      return res.json();
    })
    .then(data => {
      // Configuramos el ticket para imprimirlo
      setTicketData({
        codigo: `SRV-${String(data.servicio_id).padStart(5, '0')}`,
        ...nuevoServicio,
        fecha: new Date().toLocaleString('es-PE')
      });
      setMostrarTicket(true);
      cargarServicios(); // Recargamos la tabla
      
      // Limpiamos el formulario
      setNombreRef(''); setModelo(''); setDescripcion(''); setPrecio('');
    })
    .catch(err => { 
        console.error(err); 
        alert(`❌ Error al registrar servicio: ${err.message}`); 
    });
};

// --- NUEVA FUNCIÓN: VER TICKET EXISTENTE ---
  const verTicketExistente = (srv) => {
    setTicketData({
      codigo: `SRV-${String(srv.id).padStart(5, '0')}`,
      nombre_referencia: srv.nombre_referencia,
      equipo: srv.equipo,
      modelo: srv.modelo,
      descripcion: srv.descripcion,
      precio: parseFloat(srv.precio),
      fecha: new Date(srv.fecha_recepcion).toLocaleString('es-PE')
    });
    setMostrarTicket(true);
  };

  const cerrarTicket = () => {
    setMostrarTicket(false);
    setTicketData(null);
  };

  // Filtramos los servicios según la pestaña seleccionada
  let serviciosFiltrados = servicios.filter(srv => srv.estado === vistaTaller);

  // TRUCO DE RENDIMIENTO: Si estamos en "Entregados", ordenamos del más nuevo al más viejo y mostramos solo los últimos 50.
  if (vistaTaller === 'REALIZADO') {
    serviciosFiltrados = serviciosFiltrados.sort((a, b) => b.id - a.id).slice(0, 50);
  }

  return (
    <div className="flex flex-col lg:flex-row gap-6 w-full animate-fade-in">
      
      {/* --- COLUMNA IZQUIERDA: LISTA DE TRABAJOS --- */}
      <div className="flex-1 bg-white rounded-2xl shadow-xl border border-zinc-200 overflow-hidden flex flex-col h-[80vh]">
        <div className="p-6 border-b border-zinc-200 bg-zinc-50 flex justify-between items-end">
          <div>
            <h2 className="text-xl font-black text-black uppercase tracking-wider flex items-center gap-2">
              <span>🛠️</span> Panel de Taller
            </h2>
            <p className="text-zinc-500 text-sm mt-1">Control de equipos ingresados</p>
          </div>
          
          {/* PESTAÑAS DE NAVEGACIÓN */}
          <div className="flex bg-zinc-200 p-1 rounded-lg">
            <button 
              onClick={() => setVistaTaller('PENDIENTE')} 
              className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${vistaTaller === 'PENDIENTE' ? 'bg-white text-orange-600 shadow-sm' : 'text-zinc-500 hover:text-black'}`}
            >
              En Taller
            </button>
            <button 
              onClick={() => setVistaTaller('REALIZADO')} 
              className={`px-4 py-1.5 text-xs font-bold rounded-md transition-all ${vistaTaller === 'REALIZADO' ? 'bg-white text-green-600 shadow-sm' : 'text-zinc-500 hover:text-black'}`}
            >
              Entregados
            </button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 p-4 bg-zinc-50/50">
          {cargando ? <p className="text-center text-zinc-400 mt-10 animate-pulse">Cargando taller...</p> : (
            <div className="space-y-3">
              {serviciosFiltrados.length === 0 && (
                 <p className="text-center text-zinc-400 text-sm mt-10 italic">No hay equipos en esta lista.</p>
              )}
              {/* USAMOS LA LISTA FILTRADA EN VEZ DE LA ORIGINAL */}
              {serviciosFiltrados.map(srv => (
                <div key={srv.id} className="bg-white border border-zinc-200 p-4 rounded-xl shadow-sm flex justify-between items-center hover:border-yellow-500 transition-colors">
                  <div className="flex gap-4 items-center">
                    {/* Código de barras simulado en texto para buscar rápido */}
                    <div className="bg-zinc-100 px-3 py-2 rounded-lg border border-zinc-200 text-center">
                      <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Código</p>
                      <p className="font-mono font-black text-black">SRV-{String(srv.id).padStart(5, '0')}</p>
                    </div>
                    <div>
                      <h4 className="font-black text-black text-lg">{srv.equipo} {srv.modelo}</h4>
                      <p className="text-sm text-zinc-500">{srv.descripcion}</p>
                      <p className="text-xs text-zinc-400 mt-1">Ref: <b>{srv.nombre_referencia}</b> | Ingreso: {new Date(srv.fecha_recepcion).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="font-black text-lg text-black">S/ {parseFloat(srv.precio).toFixed(2)}</span>
                    <div className="flex gap-2 items-center">
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${srv.estado === 'PENDIENTE' ? 'bg-orange-50 text-orange-600 border-orange-200' : 'bg-green-50 text-green-600 border-green-200'}`}>
                        {srv.estado}
                      </span>
                      
                      {/* BOTÓN PARA REIMPRIMIR / VER TICKET */}
                      <button onClick={() => verTicketExistente(srv)} className="bg-zinc-100 hover:bg-yellow-500 hover:text-black p-1.5 rounded-lg border border-zinc-200 transition-colors cursor-pointer" title="Ver o Reimprimir Ticket">
                        👁️
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* --- COLUMNA DERECHA: NUEVO INGRESO --- */}
      <div className="w-full lg:w-[350px] bg-black rounded-2xl shadow-xl border-t-4 border-yellow-500 p-6 flex flex-col shrink-0 h-fit sticky top-6">
        <h3 className="text-yellow-500 font-black tracking-widest uppercase mb-6 flex items-center gap-2">
          <span>➕</span> Nuevo Ingreso
        </h3>
        
        <form onSubmit={registrarServicio} className="space-y-4">
          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Dueño / Ref.</label>
            <input type="text" value={nombreRef} onChange={e => setNombreRef(e.target.value)} placeholder="Ej. Juan o Cel. 999..." className="w-full mt-1 p-3 bg-zinc-900 border border-zinc-800 text-white rounded-xl focus:border-yellow-500 outline-none text-sm"/>
          </div>

          <div className="flex gap-3">
            <div className="w-1/3">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Equipo *</label>
              <input 
                type="text" 
                required 
                value={equipo} 
                onChange={e => setEquipo(e.target.value)} 
                placeholder="Ej. Celular" 
                className="w-full mt-1 p-3 bg-zinc-900 border border-zinc-800 text-white rounded-xl focus:border-yellow-500 outline-none text-sm"
              />
            </div>
            <div className="w-2/3">
              <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Modelo *</label>
              <input type="text" required value={modelo} onChange={e => setModelo(e.target.value)} placeholder="Ej. iPhone 13 Pro" className="w-full mt-1 p-3 bg-zinc-900 border border-zinc-800 text-white rounded-xl focus:border-yellow-500 outline-none text-sm"/>
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Falla / Trabajo a realizar *</label>
            <textarea required value={descripcion} onChange={e => setDescripcion(e.target.value)} rows="3" placeholder="Ej. Cambio de pantalla y limpieza de puerto..." className="w-full mt-1 p-3 bg-zinc-900 border border-zinc-800 text-white rounded-xl focus:border-yellow-500 outline-none text-sm resize-none"></textarea>
          </div>

          <div>
            <label className="text-[10px] font-bold text-zinc-400 uppercase tracking-wide">Precio Acordado (S/) *</label>
            <input type="number" required min="0" step="0.50" value={precio} onChange={e => setPrecio(e.target.value)} placeholder="0.00" className="w-full mt-1 p-3 bg-zinc-900 border border-zinc-800 text-yellow-500 font-black text-xl rounded-xl focus:border-yellow-500 outline-none"/>
          </div>

          <button type="submit" className="w-full mt-4 bg-yellow-500 hover:bg-yellow-400 text-black font-black uppercase tracking-widest py-4 rounded-xl transition-all shadow-lg flex justify-center items-center gap-2">
            Generar Ticket
          </button>
        </form>
      </div>

      {/* --- MODAL: TICKET DE RECEPCIÓN CON CÓDIGO DE BARRAS --- */}
      {mostrarTicket && ticketData && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex justify-center items-center p-4">
          <div className="bg-zinc-100 p-5 md:p-6 rounded-2xl shadow-2xl flex flex-col items-center gap-4 w-full max-w-sm animate-fade-in max-h-[95vh] overflow-y-auto">
            <h3 className="font-black text-black uppercase tracking-widest text-sm flex items-center gap-2"><span className="text-green-500 text-xl">✅</span> Ingreso Registrado</h3>
            
            <div className="bg-white p-6 shadow-md w-full text-black font-mono text-sm relative border-t-4 border-black" ref={ticketRef}>
              <div className="text-center mb-4 border-b border-black pb-4">
                <h1 className="text-xl font-black mb-1">TICKET DE RECEPCIÓN</h1>
                <p className="text-xs">MY PHONE - Servicio Técnico</p>
                <p className="text-[10px] mt-1">{ticketData.fecha}</p>
              </div>

              <div className="space-y-2 mb-4 text-[11px] uppercase">
                <p><b>Ref:</b> {ticketData.nombre_referencia}</p>
                <p><b>Equipo:</b> {ticketData.equipo} {ticketData.modelo}</p>
                <p className="border-t border-dashed border-zinc-300 pt-2 mt-2"><b>Trabajo:</b></p>
                <p className="font-bold">{ticketData.descripcion}</p>
              </div>

              <div className="flex justify-between font-black text-sm border-t border-b border-black py-2 mb-4">
                <span>PRECIO ACORDADO:</span>
                <span>S/ {ticketData.precio.toFixed(2)}</span>
              </div>

              {/* ¡EL CÓDIGO DE BARRAS MAGICO! */}
              <div className="flex flex-col items-center justify-center mt-4">
                <Barcode value={ticketData.codigo} height={40} width={1.5} fontSize={14} background="#ffffff" />
                <p className="text-[9px] text-center mt-2 uppercase font-bold">Pegar este código en el equipo</p>
              </div>
            </div>

            {/* --- ZONA OCULTA: SOLO PARA LA ETIQUETA ADHESIVA --- */}
            {/* Truco: Lo ponemos en posición absoluta y lo escondemos fuera de la pantalla */}
            {/* --- VISTA PREVIA DE LA ETIQUETA ADHESIVA --- */}
            <div className="w-full flex flex-col items-center mt-4 pt-4 border-t border-zinc-300">
              <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-widest mb-2">
                Vista Previa del Sticker Adhesivo
              </p>
              
              {/* Le ponemos un bordecito punteado solo por fuera para que se vea como un sticker que se puede despegar */}
              <div className="border border-dashed border-zinc-400 p-1 bg-white shadow-sm">
                
                {/* ESTO ES LO QUE SE IMPRIME (Sin bordes feos) */}
                <div ref={etiquetaRef} className="bg-white flex flex-col items-center justify-center text-black" style={{ width: '50mm', height: '25mm' }}>
                  <Barcode 
                    value={ticketData.codigo} 
                    height={35} 
                    width={1.6} 
                    fontSize={11} 
                    margin={0} 
                    background="#ffffff" 
                  />
                </div>

              </div>
            </div>

            {/* --- BOTONES DE ACCIÓN --- */}
            <div className="flex gap-2 w-full mt-2">
              <button onClick={() => handlePrintTicket()} className="flex-1 bg-yellow-500 hover:bg-yellow-400 text-black font-black py-3 rounded-xl shadow-md text-xs sm:text-sm">
                🖨️ Imprimir Ticket
              </button>

              <button onClick={() => handlePrintEtiqueta()} className="flex-1 bg-white border-2 border-black hover:bg-zinc-100 text-black font-black py-3 rounded-xl shadow-md text-xs sm:text-sm">
                🏷️ Imprimir Etiqueta
              </button>
              
              <button 
                onClick={cerrarTicket} 
                className="flex-1 bg-black hover:bg-zinc-800 text-white font-black py-3 rounded-xl shadow-md text-xs sm:text-sm"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Servicios;