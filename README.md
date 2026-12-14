# ADS – Abarrotec · Módulo de Inventario

Aplicación web local (**React 18 · Node + Express 5 · MySQL 8.0.46**) con estética **Berry Admin**, control de acceso basado en roles (**RBAC**) y capa de integración (`int_*`) que aísla el módulo de los esquemas de otros equipos.

> **Alcance:** Se implementa el **Módulo de Inventario (`MI-CU1`..`MI-CU9`, `MI-CU32`, `MI-CU33`)**. El esquema completo v2.3 (`db/`) conserva también las tablas de **Producto** (como catálogo de referencia solo lectura) y **Crédito** (solo esquema BD; no se programan).

## Casos de uso implementados
- **MI-CU1**: Registro de entrada de mercancía y lotes con bloqueo de caducados (`msj6`) y productos sin inventario (`msj7`).
- **MI-CU2**: Ajustes manuales, merma, producto dañado y conteo físico con confirmación modal y motivo obligatorio (`ADMINISTRADOR`).
- **MI-CU3**: Productos bajo en inventario por existencia vigente (`F1`) con exportación `.xlsx`/`.csv`.
- **MI-CU4**: Reporte valuado (`F7` excluyendo caducados), desglose opcional de lotes vigentes y exportación `.xlsx`/`.csv`/impresión.
- **MI-CU5**: Reporte operativo de movimientos por periodo, almacén, tipo, departamento y responsable.
- **MI-CU6 / MI-CU32**: Bitácora histórica inmutable (Kardex) protegida por triggers (`MI-RN1`) con exportación `.xlsx`.
- **MI-CU7**: Traspasos atómicos entre almacenes con confirmación modal y PEPS de lotes (`ADMINISTRADOR`).
- **MI-CU8 / MI-CU33**: Descuento automático de venta con PEPS estricto (`SELECT ... FOR UPDATE`) y desglose de componentes en Kits (`F2`).
- **MI-CU9**: Monitor preventivo de alertas (`STOCK_MINIMO`, `PROXIMO_CADUCAR`, `LOTE_CADUCADO`) con sincronización automática.
- **RNF2 / MP-RN25**: Autenticación con roles (`ADMINISTRADOR`, `EMPLEADO_CONFIANZA`, `EMPLEADO`) y ocultamiento de costos internos al rol `EMPLEADO`.

## Estructura
```
db/
  integracion/   int_* (stubs + datos de prueba + int_usuario_auth) y verificar_integridad.sql
  producto/      01_producto.sql (tablas de referencia v2.3)
  inventario/    01_inventario.sql (9 tablas + triggers)
  credito/       01_credito.sql (solo esquema)
  datos_prueba.sql
  instalar.sh    instalación manual sobre MySQL 8 existente
  generar_diccionario.py
backend/         API REST (Express 5 + mysql2 + bcryptjs + exceljs)
  src/modules/
    auth/        login JWT-HMAC y validación RBAC
    integration/ único módulo que consulta int_*
    producto/    consulta solo lectura (selectores F1/F2 para inventario)
    inventario/  almacenes, stock, entradas/lotes, ajustes, traspasos, reportes, Kardex, PEPS y alertas
  scripts/
    verify_e2e.mjs  suite E2E (15 pruebas automatizadas contra MySQL 8)
frontend/        React 18 + Vite (estética Berry Admin, @tabler/icons-react)
docs/
  integracion.md
  diccionarios/inventario_producto_credito_diccionario_datos.md
docker-compose.yml
```

## Credenciales de prueba (RBAC)
| Usuario | Contraseña | Rol | Permisos |
|---|---|---|---|
| `admin` | `admin123` *(PIN `1234`)* | `ADMINISTRADOR` | Acceso completo (incluye Ajustes, Traspasos y costos) |
| `ana` | `ana123` | `EMPLEADO_CONFIANZA` | Entradas, lotes, reportes valuado/Kardex y consulta |
| `carlos` | `carlos123` | `EMPLEADO` | Solo consulta de stock/bajos/lotes/alertas (sin costos ni reportes valuados) |

## Cómo levantar el proyecto en local

### Opción A: Con Docker (MySQL 8)
```bash
docker compose up -d
```
Crea automáticamente la base `abarrotec_inventario` (33 tablas, 10 triggers) con datos de prueba.

### Opción B: Sin Docker (Windows + XAMPP / MariaDB)
1. Abrir **XAMPP Control Panel** e iniciar **MySQL**.
2. En CMD, en la raíz del proyecto, crear y cargar la base de datos:
   ```cmd
   C:\xampp\mysql\bin\mysql.exe -u root -e "DROP DATABASE IF EXISTS abarrotec_inventario; CREATE DATABASE abarrotec_inventario CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" && C:\xampp\mysql\bin\mysql.exe -u root abarrotec_inventario < db\integracion\01_int_tablas.sql && C:\xampp\mysql\bin\mysql.exe -u root abarrotec_inventario < db\producto\01_producto.sql && C:\xampp\mysql\bin\mysql.exe -u root abarrotec_inventario < db\inventario\01_inventario.sql && C:\xampp\mysql\bin\mysql.exe -u root abarrotec_inventario < db\credito\01_credito.sql && C:\xampp\mysql\bin\mysql.exe -u root abarrotec_inventario < db\integracion\02_int_datos_prueba.sql && C:\xampp\mysql\bin\mysql.exe -u root abarrotec_inventario < db\datos_prueba.sql
   ```
3. En `backend\.env` (copiado desde `backend\.env.example`), configurar:
   ```env
   DB_USER=root
   DB_PASS=
   ```

### Backend (Express 5) — Terminal 1
```bash
cd backend
cp .env.example .env   # en Windows CMD: copy .env.example .env
npm install
npm run dev
```
API en `http://localhost:3000` (health check: `GET /api/health`).  
Para correr la suite E2E (con BD levantada y backend activo): `node backend/scripts/verify_e2e.mjs`.

### Frontend (React 18 + Vite) — Terminal 2
```bash
cd frontend
npm install
npm run dev
```
Interfaz web en `http://localhost:5173`.

## Cómo integrar con otros módulos
- **Única capa a modificar:** `db/integracion/` (tablas `int_*`) y `backend/src/modules/integration/integration.service.js`.
- **Guía detallada:** ver [`docs/integracion.md`](docs/integracion.md).
- **Diccionario de datos:** ver [`docs/diccionarios/inventario_producto_credito_diccionario_datos.md`](docs/diccionarios/inventario_producto_credito_diccionario_datos.md).
- **Endpoints principales:** `/api/health`, `/api/auth`, `/api/inventario`, `/api/productos` (solo lectura), `/api/integracion`.

