# 📱 MY PHONE — Sistema Web POS, Gestión de Taller y Analítica IA

Sistema web Full-Stack diseñado e implementado para **MY PHONE Servicio Técnico**. La plataforma digitaliza y centraliza las operaciones de Punto de Venta (POS), control de inventario, seguimiento de reparaciones en taller técnico y análisis gerencial asistido por Inteligencia Artificial (Text-to-SQL).

---

## 🚀 Características Principales

*   **🔐 Seguridad y Roles:** Autenticación basada en JWT y middlewares de autorización para proteger rutas según el perfil de usuario.
*   **🛒 Punto de Venta (POS):** Carrito de compras dinámico, cálculo de totales en tiempo real, descuento automático de inventario y generación de comprobantes.
*   **🔧 Gestión de Taller Técnico:** Seguimiento completo del ciclo de vida de equipos en reparación (recepción, diagnóstico, estado actual y entrega).
*   **📦 Control de Inventario:** Administración de productos y repuestos con alertas de stock crítico.
*   **📊 Dashboard Analítico e Historial:** Panel de indicadores clave de negocio (KPIs), historial de ventas con filtros y exportación de datos.
*   **🤖 Asistente IA (Text-to-SQL):** Chat inteligente que permite consultar métricas de ventas y taller en lenguaje natural, traduciendo las preguntas a consultas SQL seguras de solo lectura.
*   **💾 Backups Automatizados:** Script integrado en Node.js para el respaldo programado de la base de datos MySQL.

---

## 🛠️ Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Frontend** | React.js, JavaScript (ES6+), HTML5, CSS3 |
| **Backend** | Node.js, Express.js, JWT (JSON Web Tokens) |
| **Base de Datos** | MySQL (Pool de conexiones y modelo relacional) |
| **IA / APIs** | Arquitectura RESTful, Integración LLM (Text-to-SQL) |
| **Herramientas** | Git, GitHub, Scripts de Backup Automatizado |

---

## 📂 Estructura del Proyecto

```text
my-phone-system/
├── backend/
│   ├── config/
│   │   └── db.js               # Configuración del pool de conexiones a MySQL
│   ├── middlewares/            # Validación JWT y control de roles
│   ├── routes/
│   │   ├── ventas.js           # Endpoints de Punto de Venta e Historial
│   │   ├── productos.js        # Endpoints de Inventario y Stock
│   │   ├── servicios.js        # Endpoints de Taller Técnico
│   │   └── Dashboard.js        # Endpoints de métricas y analítica
│   ├── scripts/
│   │   └── backup.js           # Automatización de copias de seguridad
│   └── index.js                # Punto de entrada del servidor Express
│
└── frontend/
    └── src/
        ├── components/
        │   ├── PuntoVenta.jsx      # Interfaz POS y Facturación
        │   ├── Servicios.jsx       # Panel de control del Taller
        │   ├── HistorialVentas.jsx # Consulta y exportación de ventas
        │   └── Dashboard.jsx       # Indicadores gerenciales y analítica
        └── App.jsx                 # Enrutamiento principal
```

---

## ⚙️ Instalación y Configuración Local

### Prerrequisitos
*   Node.js (v18 o superior)
*   MySQL Server (v8.0 o superior)
*   Git

### 1. Clonar el repositorio
```bash
git clone https://github.com/tu-usuario/my-phone-system.git
cd my-phone-system
```

### 2. Configurar la Base de Datos
1. Crea una base de datos en MySQL (ej. `myphone_db`).
2. Importa el script SQL del esquema relacional incluido en la documentación del proyecto.
3. *(Recomendado para el módulo IA)* Crea un usuario de MySQL con permisos exclusivos de lectura (`SELECT`) para ejecutar las consultas generadas por el asistente.

### 3. Configurar el Backend
```bash
cd backend
npm install
```
Crea un archivo `.env` en la raíz de la carpeta `backend` con las siguientes variables:
```env
PORT=3000
DB_HOST=localhost
DB_USER=tu_usuario_mysql
DB_PASSWORD=tu_password_mysql
DB_NAME=myphone_db
JWT_SECRET=tu_clave_secreta_super_segura
AI_API_KEY=tu_api_key_llm
```
Inicia el servidor:
```bash
npm run dev
```

### 4. Configurar el Frontend
Abre una nueva terminal:
```bash
cd frontend
npm install
npm run dev
```
La aplicación estará disponible en `http://localhost:5173` (o el puerto configurado por tu empaquetador).

---

## 📈 Impacto y Resultados

*   **Eficiencia en reportes:** Reducción del tiempo de consulta de reportes gerenciales de **178.40s a 11.20s** mediante el módulo Text-to-SQL en pruebas piloto.
*   **Integridad de datos:** Eliminación de errores manuales en el registro de ventas y garantía de continuidad mediante copias de seguridad automáticas.

---

## 👨‍💻 Autor

Desarrollado como proyecto integral de Ingeniería de Software para **MY PHONE Servicio Técnico**.
