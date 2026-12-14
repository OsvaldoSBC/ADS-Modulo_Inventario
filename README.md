# ADS – Módulos Producto, Inventario y Crédito

Aplicación web local (**React 18 · Node + Express 5 · MySQL 8.0.46**) con una capa de integración (`int_*`) que aísla nuestros módulos de los cambios de otros equipos.

## Estructura
```
db/
  integracion/   int_* (stubs + datos de prueba) y verificar_integridad.sql
  producto/      01_producto.sql
  inventario/    01_inventario.sql
  credito/       01_credito.sql   (solo esquema; no se programa)
  datos_prueba.sql
  instalar.sh    instalación manual sobre un MySQL 8 existente
  generar_diccionario.py
backend/         API REST (Express 5 + mysql2)
  src/modules/
    integration/ único módulo que consulta int_*
    producto/    catálogos y CRUD de productos
    inventario/  almacenes, stock, movimientos (transaccionales) y alertas
frontend/        React 18 + Vite (proxy /api → localhost:3000)
docs/
  integracion.md
  diccionarios/inventario_producto_credito_diccionario_datos.md
docker-compose.yml
```

## Cómo levantar el proyecto en local

1. **Base de datos (MySQL 8 con Docker)**
   ```bash
   docker compose up -d
   ```
   Crea automáticamente la base `abarrotec_inventario`, las tablas y los datos de prueba.

2. **Backend (Express 5)**
   ```bash
   cd backend
   cp .env.example .env
   npm install
   npm run dev
   ```
   Disponible en `http://localhost:3000` (health check: `GET /api/health`).

3. **Frontend (React 18 + Vite)**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Disponible en `http://localhost:5173`.

> Alternativa sin Docker: usa `db/instalar.sh --con-datos-prueba` (variables: `DB_HOST DB_PORT DB_USER DB_PASS DB_NAME`).

> Los archivos SQL de la raíz (`producto.sql`, `inventario.sql`, `credito.sql`, `abarrotec_*.sql`, `mod_corte.sql`) son los originales históricos; la versión vigente es la de `db/`.
