# Abarrotec · Módulo de Inventario

Sistema web de gestión de inventario desarrollado con **React 18**, **Node.js + Express 5** y **MySQL 8**.

## Alcance
- **Módulo de Inventario** (`MI-CU1`–`MI-CU9`, `MI-CU32`, `MI-CU33`).
- **Control de acceso por roles (RBAC)** (`ADMINISTRADOR`, `EMPLEADO_CONFIANZA`, `EMPLEADO`).
- **Capa de integración (`int_*`)** desacoplada para conectar con el resto de módulos.
- Las tablas de **Producto** se mantienen solo como referencia de lectura y **Crédito** únicamente como esquema de base de datos.

## Funcionalidades
- Entradas de mercancía y lotes con control de caducidad (`MI-CU1`).
- Ajustes manuales, merma, producto dañado y conteo físico (`MI-CU2`).
- Consulta de stock bajo (`MI-CU3`) y alertas preventivas (`MI-CU9`).
- Reporte valuado (`MI-CU4`) y reporte de movimientos (`MI-CU5`) con exportación a `.xlsx`/`.csv`.
- Bitácora histórica inmutable / Kardex (`MI-CU6`, `MI-CU32`).
- Traspasos entre almacenes (`MI-CU7`).
- Descuento por venta con método PEPS y soporte de kits (`MI-CU8`, `MI-CU33`).

## Estructura
```
db/           Esquemas SQL y capa de integración (int_*)
backend/      API REST (Express 5 + MySQL)
frontend/     Interfaz web (React 18 + Vite)
docs/         Diccionario de datos y guía de integración
docker-compose.yml
```

## Requisitos
- Node.js 22+
- MySQL 8 (o Docker)

## Despliegue local

### 1. Base de datos
Con Docker:
```bash
docker compose up -d
```

Con MySQL existente, ejecutar los scripts en orden sobre la base `abarrotec_inventario`:
1. `db/integracion/01_int_tablas.sql`
2. `db/producto/01_producto.sql`
3. `db/inventario/01_inventario.sql`
4. `db/credito/01_credito.sql`

### 2. Backend
```bash
cd backend
cp .env.example .env
npm install
npm start
```
Ajustar `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME` y `CORS_ORIGIN` en `.env`.

### 3. Frontend
```bash
cd frontend
npm install
npm run build
```
Para desarrollo local usar `npm run dev` (`http://localhost:5173`).

## Acceso
| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `admin123` (PIN `1234`) | `ADMINISTRADOR` |
| `confianza` | `confianza123` | `EMPLEADO_CONFIANZA` |
| `empleado` | `empleado123` | `EMPLEADO` |

## Integración y API
- **Interfaz gráfica:** barra superior (`F3` Producto / `F4` Inventario) configurable en `frontend/src/modulesRegistry.js`, modo Claro/Oscuro y componente embebible `<InventarioModule embedded />` en `frontend/src/InventarioModule.jsx`.
- **Puntos de integración BD/API:** `db/integracion/` y `backend/src/modules/integration/integration.service.js`.
- **Rutas principales:** `/api/health`, `/api/auth`, `/api/inventario`, `/api/productos` (solo lectura), `/api/integracion`.
- **Documentación y vista rápida:** [`docs/integracion.md`](docs/integracion.md), [`docs/diccionarios/inventario_producto_credito_diccionario_datos.md`](docs/diccionarios/inventario_producto_credito_diccionario_datos.md) y [`docs/vista_rapida_inventario.html`](docs/vista_rapida_inventario.html) (sin servidor).

