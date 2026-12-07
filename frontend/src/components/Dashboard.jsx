import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';

function Dashboard({ productos, servicios }) {
  const [datos, setDatos] = useState(null);
  const [ventasHoy, setVentasHoy] = useState([]);
  const [cargando, setCargando] = useState(true);

  // CORRECCIÓN 1: API_URL dinámica para la nube
  const API_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:3000/api`;

  useEffect(() => {
    const cargarDashboard = async () => {
      const token = localStorage.getItem('token_myphone');
      const headers = { 'Authorization': `Bearer ${token}` };

      try {
        const [resDash, resVentas] = await Promise.all([
          fetch(`${API_URL}/dashboard`, { headers }),
          fetch(`${API_URL}/ventas`, { headers })
        ]);

        // CORRECCIÓN 2: Validamos ambas peticiones antes de avanzar
        if (!resDash.ok || !resVentas.ok) throw new Error("Error de conexión con el servidor");
        
        const dataDash = await resDash.json();
        const dataVentas = await resVentas.json();

        const hoy = new Date().toISOString().split('T')[0];
        const filtradasHoy = dataVentas.filter(v => {
          const fechaVentaDate = new Date(v.fecha_venta);
          const fechaLocal = new Date(fechaVentaDate.getTime() - (fechaVentaDate.getTimezoneOffset() * 60000)).toISOString().split('T')[0];
          return fechaLocal === hoy;
        });

        setDatos(dataDash);
        setVentasHoy(filtradasHoy);
        setCargando(false);
      } catch (err) {
        console.error(err);
        setCargando(false);
      }
    };
    
    cargarDashboard();
  }, [API_URL]);

  const productosBajoStock = productos.filter(p => p.stock > 0 && p.stock <= 5);
  const productosAgotados = productos.filter(p => p.stock === 0);
  const serviciosPendientes = (servicios || []).filter(s => s.estado === 'PENDIENTE').length;

  const ingresosProductos = ventasHoy.filter(v => Number(v.cant_productos || 0) > 0 && Number(v.cant_servicios || 0) === 0).reduce((acc, v) => acc + parseFloat(v.total), 0);
  const ingresosServicios = ventasHoy.filter(v => Number(v.cant_servicios || 0) > 0 && Number(v.cant_productos || 0) === 0).reduce((acc, v) => acc + parseFloat(v.total), 0);
  const ingresosMixtos = ventasHoy.filter(v => Number(v.cant_productos || 0) > 0 && Number(v.cant_servicios || 0) > 0).reduce((acc, v) => acc + parseFloat(v.total), 0);

  if (cargando) return <div className="p-12 text-center text-xl font-bold animate-pulse text-zinc-500">Analizando datos comerciales...</div>;

  if (!datos || !datos.kpis) return (
    <div className="p-12 text-center bg-red-50 rounded-2xl border border-red-200 mt-10">
      <h2 className="text-2xl font-black text-red-500 mb-2">❌ Error de Conexión</h2>
      <p className="text-zinc-600">No se pudieron calcular las estadísticas. Revisa la terminal del Backend.</p>
    </div>
  );

  return (
    <div className="w-full animate-fade-in space-y-6">
      
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        
        <div className="bg-black rounded-2xl p-6 shadow-xl border-t-4 border-yellow-500 flex flex-col justify-between">
          <div>
            <p className="text-yellow-500 text-[10px] font-bold tracking-[0.2em] uppercase mb-1">Ingresos Hoy</p>
            <h3 className="text-4xl font-black text-white">S/ {parseFloat(datos.kpis.ingresos_hoy).toFixed(2)}</h3>
          </div>
          
          <div className="mt-4 flex flex-col gap-1.5 border-t border-zinc-800 pt-3">
            <div className="flex justify-between text-[10px]">
              <span className="text-zinc-500 font-bold uppercase">🛒 Solo Ventas:</span>
              <span className="text-white">S/ {ingresosProductos.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[10px]">
              <span className="text-zinc-500 font-bold uppercase">🛠️ Solo Taller:</span>
              <span className="text-white">S/ {ingresosServicios.toFixed(2)}</span>
            </div>
            {ingresosMixtos > 0 && (
              <div className="flex justify-between text-[10px]">
                <span className="text-zinc-500 font-bold uppercase">🔄 Mixtas:</span>
                <span className="text-white">S/ {ingresosMixtos.toFixed(2)}</span>
              </div>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-xl border-t-4 border-black">
          <p className="text-zinc-500 text-[10px] font-bold tracking-[0.2em] uppercase mb-1">Total en Inventario</p>
          <h3 className="text-4xl font-black text-black">{productos.length}</h3>
          <p className="text-zinc-500 text-xs mt-2">Productos registrados</p>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-xl border-t-4 border-orange-500">
          <p className="text-orange-500 text-[10px] font-bold tracking-[0.2em] uppercase mb-1">Equipos en Taller</p>
          <h3 className="text-4xl font-black text-orange-600">{serviciosPendientes}</h3>
          <p className="text-orange-400 text-xs mt-2">Trabajos pendientes</p>
        </div>

        <div className="bg-red-50 rounded-2xl p-6 shadow-xl border-t-4 border-red-500">
          <p className="text-red-500 text-[10px] font-bold tracking-[0.2em] uppercase mb-1">Requieren Atención</p>
          <h3 className="text-4xl font-black text-red-600">{productosBajoStock.length + productosAgotados.length}</h3>
          <p className="text-red-400 text-xs mt-2">Productos por agotarse</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <div className="bg-white lg:col-span-2 rounded-2xl shadow-xl border-t-4 border-black p-6 flex flex-col h-[340px]">
          <h3 className="text-sm font-black text-black uppercase tracking-wider mb-4 flex items-center gap-2">
            <span className="text-yellow-500">📊</span> Rendimiento 7 Días
          </h3>
          <div className="flex-1 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={datos.grafico}>
                <XAxis dataKey="fecha" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#888888" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `S/${value}`} />
                <Tooltip cursor={{fill: '#f4f4f5'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                <Bar dataKey="total" fill="#eab308" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-black rounded-2xl shadow-xl p-6 border-t-4 border-yellow-500 h-[340px] flex flex-col">
          <h3 className="text-sm font-black text-yellow-500 uppercase tracking-wider mb-4 flex items-center gap-2 shrink-0">
            <span>🔥</span> Top 5 Más Vendidos
          </h3>
          <ul className="space-y-3 overflow-y-auto pr-2 flex-1 scrollbar-thin scrollbar-thumb-zinc-700 scrollbar-track-transparent">
            {/* CORRECCIÓN 3: <li> en vez de <p> dentro de <ul> */}
            {datos.topVentas.length === 0 ? <li className="text-zinc-500 text-xs italic text-center mt-10">La semana acaba de empezar.</li> : 
              datos.topVentas.map((prod, idx) => (
                <li key={idx} className="flex justify-between items-center bg-zinc-900 p-3 rounded-xl border border-zinc-800 hover:border-yellow-500/50 transition-colors">
                  <div className="flex items-center gap-3 truncate pr-2">
                    <span className="text-yellow-500 font-black text-lg">#{idx + 1}</span>
                    <span className="text-white text-xs font-bold truncate">{prod.nombre}</span>
                  </div>
                  <span className="text-xs bg-yellow-500 text-black px-2 py-1 rounded font-black shrink-0">{prod.total_vendido} uds</span>
                </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        <div className="bg-white rounded-2xl shadow-xl border-t-4 border-red-500 p-6 h-[300px] flex flex-col">
          <h3 className="text-sm font-black text-black uppercase tracking-wider mb-4 flex items-center gap-2 shrink-0">
            <span className="text-red-500">🥶</span> Capital Estancado (+6 Meses)
          </h3>
          <ul className="space-y-2 overflow-y-auto pr-2 flex-1 scrollbar-thin scrollbar-thumb-zinc-300">
            {/* CORRECCIÓN 3: <li> en vez de <p> */}
            {datos.estancados.length === 0 ? <li className="text-zinc-500 text-xs italic text-center mt-10">¡Todo se vende muy bien!</li> :
              datos.estancados.map((prod, idx) => (
                <li key={idx} className="flex justify-between items-center p-3 bg-red-50 border border-red-100 rounded-lg">
                  <span className="font-bold text-sm text-black truncate pr-2">{prod.nombre}</span>
                  <div className="flex flex-col items-end shrink-0">
                    <span className="text-[10px] text-red-500 font-bold uppercase">{prod.ultima_venta ? `Última: ${new Date(prod.ultima_venta).toLocaleDateString()}` : 'NUNCA VENDIDO'}</span>
                    <span className="text-xs font-black text-black">Stock: {prod.stock}</span>
                  </div>
                </li>
            ))}
          </ul>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border-t-4 border-orange-500 p-6 h-[300px] flex flex-col">
          <h3 className="text-sm font-black text-black uppercase tracking-wider mb-4 flex items-center gap-2 shrink-0">
            <span className="text-orange-500">⚠️</span> Alerta: Bajo Stock
          </h3>
          <ul className="space-y-2 overflow-y-auto pr-2 flex-1 scrollbar-thin scrollbar-thumb-zinc-300">
            {/* CORRECCIÓN 3: <li> en vez de <p> */}
            {productosAgotados.length === 0 && productosBajoStock.length === 0 ? <li className="text-zinc-500 text-xs italic text-center mt-10">Inventario 100% Sano</li> :
              [...productosAgotados, ...productosBajoStock].map((p) => (
                <li key={p.id} className={`flex justify-between items-center p-3 border rounded-lg ${p.stock === 0 ? 'bg-red-50 border-red-200' : 'bg-orange-50 border-orange-200'}`}>
                  <span className="font-bold text-sm text-black truncate pr-4">{p.nombre}</span>
                  <span className={`text-xs font-black px-2 py-1 rounded shrink-0 ${p.stock === 0 ? 'text-red-500 bg-red-100' : 'text-orange-600 bg-orange-100'}`}>{p.stock} ud.</span>
                </li>
            ))}
          </ul>
        </div>
      </div>

    </div>
  );
}

export default Dashboard;