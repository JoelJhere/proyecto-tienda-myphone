import { useEffect, useState, useRef } from 'react'
import Barcode from 'react-barcode'
import { useReactToPrint } from 'react-to-print'
import PuntoVenta from './components/PuntoVenta'
import HistorialVentas from './components/HistorialVentas'
import Dashboard from './components/Dashboard';
import Servicios from './components/Servicios';

function App() {
  // --- ESTADOS DE SEGURIDAD (LOGIN REAL) ---
  const [estaAutenticado, setEstaAutenticado] = useState(!!localStorage.getItem('token_myphone'));  
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [errorLogin, setErrorLogin] = useState(false);

  // --- ESTADOS DE NAVEGACIÓN ---
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [vistaActual, setVistaActual] = useState('ventas')
  const [carrito, setCarrito] = useState([]);

  // --- ESTADOS DE INVENTARIO ---
  const [productos, setProductos] = useState([])
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modoGenerar, setModoGenerar] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const [precioCompra, setPrecioCompra] = useState('')
  const [precioVenta, setPrecioVenta] = useState('')
  const [stock, setStock] = useState('')
  const [productoEditandoId, setProductoEditandoId] = useState(null)
  const [servicios, setServicios] = useState([]);
  const [busquedaInventario, setBusquedaInventario] = useState('');

  // --- ESTADOS DEL VISOR ---
  const [codigoVisualizar, setCodigoVisualizar] = useState(null);
  const visorRef = useRef(null);
  const handlePrintVisor = useReactToPrint({ contentRef: visorRef });

  const componenteRef = useRef(null);
  const handlePrint = useReactToPrint({ contentRef: componenteRef });

  const [nombreUsuario, setNombreUsuario] = useState(localStorage.getItem('nombre_myphone') || '');
  const rolUsuario = localStorage.getItem('rol_myphone');

  // ==========================================
  // CEREBRO: FUNCIONES CON SEGURIDAD (JWT)
  // ==========================================

  // CORRECCIÓN 1: Preparado para la nube usando variables de entorno de Vite
  const API_URL = import.meta.env.VITE_API_URL || `http://${window.location.hostname}:3000/api`;

  // 1. INICIAR SESIÓN
  const iniciarSesion = (e) => {
    e.preventDefault();
    fetch(`${API_URL}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario, password })
    })
    .then(res => res.json())
    .then(data => {
      if (data.token) {
        localStorage.setItem('token_myphone', data.token);
        localStorage.setItem('nombre_myphone', data.nombre); 
        localStorage.setItem('rol_myphone', data.rol); // <--- AÑADIMOS ESTO
        
        setEstaAutenticado(true);
        setNombreUsuario(data.nombre); 
        setErrorLogin(false);
      } else {
        setErrorLogin(true);
      }
    })
    .catch(err => {
      console.error("Error de conexión:", err);
      setErrorLogin(true); 
    });
  };

  // 2. CERRAR SESIÓN
  const cerrarSesion = () => {
    localStorage.removeItem('token_myphone');
    localStorage.removeItem('nombre_myphone');
    setEstaAutenticado(false);
    setProductos([]); 
    setUsuario('');
    setPassword('');
  };

  // 3. CARGAR PRODUCTOS
  const cargarProductos = () => {
    const token = localStorage.getItem('token_myphone');
    
    fetch(`${API_URL}/productos`, { 
      headers: { 'Authorization': `Bearer ${token}` } 
    })
      .then(res => {
        if (!res.ok) throw new Error("No autorizado");
        return res.json();
      })
      .then(datos => setProductos(datos))
      .catch(err => {
        console.error("Error al cargar:", err);
        cerrarSesion(); 
      });
  }

  // 3.5 CARGAR SERVICIOS 
  const cargarServicios = () => {
    const token = localStorage.getItem('token_myphone');
    fetch(`${API_URL}/servicios`, { 
      headers: { 'Authorization': `Bearer ${token}` } 
    })
      .then(res => res.json())
      .then(datos => setServicios(datos))
      .catch(err => console.error("Error al cargar servicios:", err));
  }

  // 4. ELIMINAR (Blindado contra errores de FK)
  const eliminarProducto = (id, nombre) => {
    if (window.confirm(`⚠️ ¿Estás seguro de eliminar:\n"${nombre}"?`)) {
      const token = localStorage.getItem('token_myphone');
      fetch(`${API_URL}/productos/${id}`, {  
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(async res => {
          // CORRECCIÓN 2: Atrapamos el error que manda el backend
          if (!res.ok) {
            const data = await res.json();
            throw new Error(data.error || "Error al eliminar el producto");
          }
          cargarProductos();
        })
        .catch(err => {
          console.error(err);
          alert(`❌ ${err.message}`);
        });
    }
  };

  // 5. GUARDAR / EDITAR (Blindado contra códigos duplicados)
  const guardarProducto = (evento) => {
    evento.preventDefault();
    const token = localStorage.getItem('token_myphone');
    const productoData = {
      codigo_barras: codigo, nombre, precio_compra: parseFloat(precioCompra),
      precio_venta: parseFloat(precioVenta), stock: parseInt(stock), categoria_id: null
    };

    const url = productoEditandoId ? `${API_URL}/productos/${productoEditandoId}` : `${API_URL}/productos`;
    const method = productoEditandoId ? 'PUT' : 'POST';

    fetch(url, {
      method: method,
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}` 
      },
      body: JSON.stringify(productoData)
    })
    .then(async res => {
      // CORRECCIÓN 3: Atrapamos el error si el código de barras ya existe
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Error al guardar el producto");
      }
      cargarProductos();
      cerrarYLimpiarModal();
    })
    .catch(err => {
      console.error(err);
      alert(`❌ Atención: ${err.message}`);
    });
  };

  useEffect(() => {
    if (estaAutenticado) {
      cargarProductos();
      cargarServicios(); 
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estaAutenticado]);

  const generarNuevoCodigo = () => { setCodigo('MYP-' + Date.now().toString().slice(-8)); }
  const navegarA = (vista) => { setVistaActual(vista); setIsMenuOpen(false); };
  const abrirModalEditar = (producto) => {
    setProductoEditandoId(producto.id); setCodigo(producto.codigo_barras); setNombre(producto.nombre);
    setPrecioCompra(producto.precio_compra); setPrecioVenta(producto.precio_venta); setStock(producto.stock);
    setModoGenerar(false); setIsModalOpen(true);
  };
  const cerrarYLimpiarModal = () => {
    setIsModalOpen(false); setProductoEditandoId(null);
    setCodigo(''); setNombre(''); setPrecioCompra(''); setPrecioVenta(''); setStock('');
  };

  // --- LÓGICA DEL BUSCADOR DE INVENTARIO ---
  const productosFiltrados = productos.filter(producto => 
    producto.nombre.toLowerCase().includes(busquedaInventario.toLowerCase()) ||
    producto.codigo_barras.toLowerCase().includes(busquedaInventario.toLowerCase())
  );

  // ==========================================
  // PANTALLA DE BLOQUEO (LOGIN)
  // ==========================================
  if (!estaAutenticado) {
    return (
      <div className="min-h-screen bg-zinc-100 flex justify-center items-center p-4 font-sans relative overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-yellow-500/20 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-black/10 rounded-full blur-3xl"></div>

        <div className="w-full max-w-md bg-black rounded-3xl shadow-2xl border-t-4 border-yellow-500 p-8 z-10">
          <div className="text-center mb-10">
            <div className="bg-yellow-500 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg">
              <span className="text-3xl">💻</span>
            </div>
            <h1 className="text-3xl font-black text-white tracking-widest uppercase">
              MY PH<span className="text-yellow-500">O</span>NE
            </h1>
            <p className="text-yellow-500 text-[10px] font-bold tracking-[0.3em] uppercase mt-2">
              Panel de Administración
            </p>
          </div>

          <form onSubmit={iniciarSesion} className="space-y-5">
            <div>
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wide">Usuario</label>
              <input type="text" value={usuario} onChange={(e) => setUsuario(e.target.value)} required 
                className="w-full mt-1 p-3 bg-zinc-900 border border-zinc-800 text-white rounded-xl focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all" placeholder="Ingresa tu usuario"/>
            </div>
            <div>
              <label className="text-xs font-bold text-zinc-400 uppercase tracking-wide">Contraseña</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required 
                className="w-full mt-1 p-3 bg-zinc-900 border border-zinc-800 text-white rounded-xl focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none transition-all" placeholder="••••••••"/>
            </div>

            {errorLogin && (
              <p className="text-red-500 text-xs font-bold text-center bg-red-500/10 py-2 rounded-lg border border-red-500/20">
                ⚠️ Usuario o contraseña incorrectos.
              </p>
            )}

            <button type="submit" className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black uppercase tracking-widest py-4 rounded-xl transition-all shadow-lg shadow-yellow-500/20 mt-4">
              Ingresar al Sistema
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==========================================
  // RENDERIZADO PRINCIPAL DE LA APLICACIÓN
  // ==========================================
  return (
    <div className="min-h-screen bg-zinc-50 font-sans text-zinc-800 relative flex overflow-hidden">
      
      {/* MENU LATERAL */}
      {isMenuOpen && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden backdrop-blur-sm transition-opacity" onClick={() => setIsMenuOpen(false)}></div>}

      <aside className={`fixed inset-y-0 left-0 w-72 bg-black border-r border-zinc-800 z-50 transform transition-transform duration-300 ease-in-out ${isMenuOpen ? 'translate-x-0' : '-translate-x-full'} lg:relative lg:translate-x-0 flex flex-col shadow-2xl`}>
        <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-yellow-500 p-2 rounded-lg"><svg className="w-6 h-6 text-black" fill="currentColor" viewBox="0 0 24 24"><path d="M20 18c1.1 0 1.99-.9 1.99-2L22 6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2H0v2h24v-2h-4zM4 6h16v10H4V6z" /></svg></div>
            <div><h1 className="text-xl font-black text-white tracking-widest uppercase">MY PH<span className="text-yellow-500">O</span>NE</h1></div>
          </div>
          <button onClick={() => setIsMenuOpen(false)} className="lg:hidden text-zinc-400 hover:text-yellow-500 text-3xl">&times;</button>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <button onClick={() => navegarA('ventas')} className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-xl font-bold transition-all ${vistaActual === 'ventas' ? 'bg-zinc-900 text-yellow-500 border-l-4 border-yellow-500' : 'text-zinc-400 hover:bg-zinc-900/50 hover:text-white'}`}><span className="text-xl">🛒</span> Punto de Venta</button>
          <button onClick={() => navegarA('servicios')} className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-xl font-bold transition-all ${vistaActual === 'servicios' ? 'bg-zinc-900 text-yellow-500 border-l-4 border-yellow-500' : 'text-zinc-400 hover:bg-zinc-900/50 hover:text-white'}`}><span className="text-xl">🛠️</span> Taller / Servicios</button>
          <button onClick={() => navegarA('inventario')} className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-xl font-bold transition-all ${vistaActual === 'inventario' ? 'bg-zinc-900 text-yellow-500 border-l-4 border-yellow-500' : 'text-zinc-400 hover:bg-zinc-900/50 hover:text-white'}`}><span className="text-xl">📦</span> Inventario</button>
          <button onClick={() => navegarA('historial')} className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-xl font-bold transition-all ${vistaActual === 'historial' ? 'bg-zinc-900 text-yellow-500 border-l-4 border-yellow-500' : 'text-zinc-400 hover:bg-zinc-900/50 hover:text-white'}`}><span className="text-xl">📜</span> Historial Ventas</button>
          <button onClick={() => navegarA('dashboard')} className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-xl font-bold transition-all ${vistaActual === 'dashboard' ? 'bg-zinc-900 text-yellow-500 border-l-4 border-yellow-500' : 'text-zinc-400 hover:bg-zinc-900/50 hover:text-white'}`}><span className="text-xl">📊</span> Dashboard</button>
        </nav>

        {/* PIE DEL MENÚ: USUARIO Y CERRAR SESIÓN */}
        <div className="p-4 border-t border-zinc-800 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-zinc-800 border border-yellow-500 flex items-center justify-center text-yellow-500 font-bold uppercase">
              {nombreUsuario ? nombreUsuario.charAt(0) : 'U'}
            </div>
            <span className="text-sm font-semibold text-zinc-300 capitalize">
              {nombreUsuario || 'Usuario'}
            </span>
          </div>
          <button onClick={cerrarSesion} className="text-zinc-500 hover:text-red-500 transition-colors p-2 bg-zinc-900/50 rounded-lg" title="Cerrar Sesión">
            🚪
          </button>
        </div>
      </aside>

      <main className="flex-1 h-screen overflow-y-auto p-4 md:p-8">
        <div className="max-w-6xl mx-auto space-y-8">
          
          <header className="bg-black p-4 md:p-6 rounded-2xl shadow-xl border-b-4 border-yellow-500 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-4 w-full md:w-auto">
              <button onClick={() => setIsMenuOpen(true)} className="lg:hidden text-yellow-500 hover:text-white transition-colors p-2 bg-zinc-900 rounded-lg">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
              </button>
              <div>
                <h2 className="text-2xl font-black text-white uppercase tracking-wider flex items-center gap-2">
                  {vistaActual === 'ventas' && '🛒 Nueva Venta'}
                  {vistaActual === 'servicios' && '🛠️ Taller Técnico'}
                  {vistaActual === 'inventario' && '📦 Control de Inventario'}
                  {vistaActual === 'historial' && '📜 Historial de Ventas'}
                  {vistaActual === 'dashboard' && '📊 Dashboard'}
                </h2>
              </div>
            </div>
            {vistaActual === 'inventario' && rolUsuario === 'admin' && ( 
              <button onClick={() => setIsModalOpen(true)} className="w-full md:w-auto bg-yellow-500 hover:bg-yellow-400 text-black px-6 py-3 rounded-xl font-extrabold uppercase tracking-wide transition-all shadow-lg flex items-center justify-center gap-2">
                <span className="text-xl">+</span> Registrar Producto
              </button>
            )}
          </header>

          {/* PANTALLA 1: INVENTARIO */}
          {vistaActual === 'inventario' && (
            <div className="space-y-4 animate-fade-in">
              
              <div className="bg-white p-4 rounded-2xl shadow-xl border border-zinc-200 flex items-center gap-3 transition-shadow focus-within:border-yellow-500 focus-within:ring-2 focus-within:ring-yellow-500/20">
                <span className="text-xl">🔍</span>
                <input
                  type="text"
                  autoFocus
                  placeholder="Buscar producto por nombre o código..."
                  value={busquedaInventario}
                  onChange={(e) => setBusquedaInventario(e.target.value)}
                  className="w-full bg-transparent outline-none text-black font-medium placeholder-zinc-400"
                />
                {busquedaInventario && (
                  <button onClick={() => setBusquedaInventario('')} className="text-zinc-400 hover:text-red-500 transition-colors cursor-pointer font-bold px-2">
                    ✖
                  </button>
                )}
              </div>

              <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 overflow-hidden">
                <div className="overflow-x-auto pb-2">
                  <table className="w-full text-left border-collapse whitespace-nowrap min-w-max">
                    <thead>
                      <tr className="bg-black text-yellow-500 text-xs font-bold uppercase tracking-widest border-b-2 border-yellow-500">
                        <th className="p-4 px-6">Código</th>
                        <th className="p-4 px-6">Producto</th>
                        <th className="p-4 px-6">Costo</th>
                        <th className="p-4 px-6">Precio Venta</th>
                        <th className="p-4 px-6">Stock</th>
                        {rolUsuario === 'admin' && (
                        <th className="p-4 px-6 text-center">Acciones</th>
                        )}
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-zinc-100">
                      
                      {productosFiltrados.length === 0 ? (
                        <tr>
                          <td colSpan="6" className="p-12 text-center text-zinc-500 font-medium">
                            <span className="text-3xl block mb-2">🕵️‍♂️</span>
                            No se encontraron productos que coincidan con "<span className="text-black font-bold">{busquedaInventario}</span>"
                          </td>
                        </tr>
                      ) : (
                        productosFiltrados.map(producto => (
                          <tr key={producto.id} className="hover:bg-zinc-50 transition-colors group">
                            <td className="p-4 px-6 text-zinc-500 font-mono text-sm group-hover:text-black transition-colors">
                              <div className="flex items-center gap-3">
                                <span>{producto.codigo_barras}</span>
                                <button onClick={() => setCodigoVisualizar(producto.codigo_barras)} className="opacity-0 group-hover:opacity-100 bg-zinc-200 hover:bg-yellow-500 hover:text-black text-zinc-600 p-1.5 rounded-md transition-all cursor-pointer" title="Ver/Imprimir Etiqueta">👁️</button>
                              </div>
                            </td>
                            <td className="p-4 px-6 text-black font-semibold">{producto.nombre}</td>
                            <td className="p-4 px-6 text-zinc-500 font-medium">S/ {producto.precio_compra}</td>
                            <td className="p-4 px-6 text-black font-black">S/ {producto.precio_venta}</td>
                            <td className="p-4 px-6">
                              <span className={`px-4 py-1.5 rounded-full text-xs font-bold border ${producto.stock > 5 ? 'bg-white border-yellow-500 text-black shadow-sm' : 'bg-red-50 border-red-200 text-red-600'}`}>{producto.stock} uds</span>
                            </td>
                            {rolUsuario === 'admin' && (
                            <td className="p-4 px-6 flex justify-center gap-2">
                              <button onClick={() => abrirModalEditar(producto)} className="bg-zinc-100 hover:bg-yellow-500 hover:text-black text-zinc-600 p-2 rounded-lg transition-colors shadow-sm border border-zinc-200 hover:border-yellow-500">✏️</button>
                              <button onClick={() => eliminarProducto(producto.id, producto.nombre)} className="bg-zinc-100 hover:bg-red-500 hover:text-white text-zinc-600 p-2 rounded-lg transition-colors shadow-sm border border-zinc-200 hover:border-red-500">🗑️</button>
                            </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* --- RENDERIZADO DE COMPONENTES EXTERNOS --- */}
          {vistaActual === 'ventas' && <PuntoVenta productos={productos} carrito={carrito} setCarrito={setCarrito} nombreCajero={nombreUsuario} />}
          {vistaActual === 'servicios' && <Servicios />}     
          {vistaActual === 'historial' && <HistorialVentas />}
          {vistaActual === 'dashboard' && <Dashboard productos={productos} servicios={servicios} />}
        </div>
      </main>

      {/* --- MODAL DE REGISTRO / EDICIÓN --- */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex justify-center items-center z-[60] p-4 md:p-6">
          
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
            
            <div className="p-4 md:p-6 bg-black flex justify-between items-center z-10 shrink-0">
              <h2 className="text-lg md:text-xl font-bold text-white flex items-center gap-2">
                <span className="text-yellow-500">{productoEditandoId ? '✏️' : '➕'}</span> 
                {productoEditandoId ? 'Editar Producto' : 'Registro de Producto'}
              </h2>
              <button onClick={cerrarYLimpiarModal} className="text-3xl text-zinc-400 hover:text-yellow-500 transition-colors leading-none">&times;</button>
            </div>

            <form onSubmit={guardarProducto} className="p-4 md:p-6 space-y-5 overflow-y-auto flex-1">
              <div className="flex bg-zinc-100 p-1 rounded-xl shrink-0">
                <button type="button" onClick={() => {setModoGenerar(false); setCodigo('')}} className={`flex-1 py-2 rounded-lg font-semibold text-sm transition-all ${!modoGenerar ? 'bg-black text-yellow-500 shadow-md' : 'text-zinc-500 hover:text-black'}`}>📦 Código de Fábrica</button>
                <button type="button" onClick={() => {setModoGenerar(true); generarNuevoCodigo()}} className={`flex-1 py-2 rounded-lg font-semibold text-sm transition-all ${modoGenerar ? 'bg-black text-yellow-500 shadow-md' : 'text-zinc-500 hover:text-black'}`}>🏷️ Generar Etiqueta</button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 items-start">
                <div className="space-y-3 md:space-y-4">
                  <div><label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wide">Código de Barras</label><input type="text" value={codigo} onChange={e => setCodigo(e.target.value)} required placeholder={modoGenerar ? "Escanee la etiqueta" : "Escanee el producto"} className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-xl focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none font-mono text-base text-black transition-all"/></div>
                  <div><label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wide">Nombre del Producto</label><input type="text" value={nombre} onChange={e => setNombre(e.target.value)} required placeholder="Ej. Mica de Vidrio S24" className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-xl focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none text-black transition-all"/></div>
                  <div className="grid grid-cols-2 gap-3">
                    <div><label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wide">Costo</label><input type="number" step="0.01" placeholder="S/ 0.00" value={precioCompra} onChange={e => setPrecioCompra(e.target.value)} required className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-xl focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none text-black transition-all"/></div>
                    <div><label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wide">Venta</label><input type="number" step="0.01" placeholder="S/ 0.00" value={precioVenta} onChange={e => setPrecioVenta(e.target.value)} required className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-xl focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none text-black transition-all"/></div>
                  </div>
                  <div><label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wide">Stock Inicial</label><input type="number" placeholder="Cantidad" value={stock} onChange={e => setStock(e.target.value)} required className="w-full p-2.5 bg-zinc-50 border border-zinc-200 rounded-xl focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none text-black transition-all"/></div>
                </div>

                <div className="bg-zinc-50 p-4 rounded-2xl border border-zinc-200 flex flex-col items-center justify-center space-y-4 min-h-[180px] md:min-h-[280px]">
                  {modoGenerar && codigo ? (
                    <>
                      <div className="bg-white p-3 rounded-lg shadow-sm border border-zinc-200 w-full flex justify-center" ref={componenteRef}><Barcode value={codigo} width={1.3} height={35} fontSize={11} background="#ffffff" lineColor="#000000" /></div>
                      <button type="button" onClick={() => handlePrint()} className="bg-black hover:bg-zinc-800 text-yellow-500 px-5 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors shadow-md">
                        <span>🖨️</span> Imprimir Etiqueta
                      </button>
                      <p className="text-[10px] text-zinc-500 text-center font-medium leading-relaxed hidden sm:block">1. Imprime la etiqueta<br/>2. Pégala en el producto<br/>3. Escanéala arriba</p>
                    </>
                  ) : (
                    <div className="text-center space-y-3"><div className="w-12 h-12 md:w-14 md:h-14 bg-black rounded-full flex items-center justify-center mx-auto shadow-inner"><span className="text-lg md:text-xl">🔫</span></div><p className="text-xs text-zinc-600 font-bold uppercase tracking-wide">Listo para escanear<br/><span className="text-yellow-600">código de fábrica</span></p></div>
                  )}
                </div>
              </div>

              <button type="submit" className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-extrabold uppercase tracking-widest py-3 md:py-3.5 rounded-xl transition-all shadow-lg hover:shadow-yellow-500/30 shrink-0">
                {productoEditandoId ? 'Actualizar Producto' : 'Guardar Producto en Sistema'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- MINI MODAL: VISOR DE CÓDIGO DE RECUPERACIÓN --- */}
      {codigoVisualizar && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex justify-center items-center z-[70] p-4">
          <div className="bg-white p-6 rounded-2xl shadow-2xl border-2 border-black flex flex-col items-center gap-4 w-full max-w-sm">
            <div className="flex justify-between w-full items-center mb-2">
              <h3 className="font-bold text-black uppercase tracking-widest text-xs flex items-center gap-2"><span className="text-yellow-500 text-lg">🏷️</span> Etiqueta</h3>
              <button onClick={() => setCodigoVisualizar(null)} className="text-zinc-400 hover:text-red-500 text-3xl leading-none transition-colors cursor-pointer">&times;</button>
            </div>
            <div className="bg-white p-4 rounded-xl border border-zinc-200 w-full flex justify-center" ref={visorRef}>
              <Barcode value={codigoVisualizar} width={1.8} height={50} fontSize={13} background="#ffffff" lineColor="#000000" />
            </div>
            <button onClick={() => handlePrintVisor()} className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-black uppercase tracking-widest py-3 rounded-xl transition-all shadow-md border border-black flex justify-center items-center gap-2 cursor-pointer">
              <span>🖨️</span> Imprimir
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App