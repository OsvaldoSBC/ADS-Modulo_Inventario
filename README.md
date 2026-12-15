# Abarrotec · Producto e Inventario

Sistema web de gestión para tienda de abarrotes que integra el Módulo de Producto (`F3`) y el Módulo de Inventario (`F4`) con React 18, Node.js + Express 5.3 y MySQL 8.

## Alcance
- **Módulo de Producto** (`MP-CU10`–`MP-CU19`).
- **Módulo de Inventario** (`MI-CU1`–`MI-CU9`).
- **Control de acceso por roles (RBAC)** (`ADMINISTRADOR`, `EMPLEADO_CONFIANZA`, `EMPLEADO`).
- **Capa de integración (`int_*`)** desacoplada para conectar con el resto de módulos del sistema.

## Estructura
```
db/           Esquemas SQL y capa de integración (int_*)
backend/      API REST MVC (Express 5.3 + MySQL)
frontend/     Interfaz web unificada (React 18 + Vite)
docker-compose.yml
```

## Requisitos
- Node.js 22+
- MySQL 8.0+ (o MariaDB 10.4+ en XAMPP)

## Despliegue local

### 1. Base de datos

Con Docker:
```bash
docker compose up -d
```

Con XAMPP en Windows (desde la raíz del repositorio en CMD):
```bat
C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE USER IF NOT EXISTS 'abarrotec'@'localhost' IDENTIFIED BY 'abarrotec123'; CREATE USER IF NOT EXISTS 'abarrotec'@'127.0.0.1' IDENTIFIED BY 'abarrotec123'; GRANT ALL PRIVILEGES ON *.* TO 'abarrotec'@'localhost'; GRANT ALL PRIVILEGES ON *.* TO 'abarrotec'@'127.0.0.1'; FLUSH PRIVILEGES;"
C:\xampp\mysql\bin\mysql.exe -u root -e "DROP DATABASE IF EXISTS abarrotec_pos; CREATE DATABASE abarrotec_pos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
C:\xampp\mysql\bin\mysql.exe -u root abarrotec_pos < db\integracion\01_int_tablas.sql
C:\xampp\mysql\bin\mysql.exe -u root abarrotec_pos < db\producto\01_producto.sql
C:\xampp\mysql\bin\mysql.exe -u root abarrotec_pos < db\inventario\01_inventario.sql
C:\xampp\mysql\bin\mysql.exe -u root abarrotec_pos < db\integracion\02_int_datos_prueba.sql
C:\xampp\mysql\bin\mysql.exe -u root abarrotec_pos < db\datos_prueba.sql
```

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
Para desarrollo local ejecutar `npm run dev` (`http://localhost:5173`).

## Acceso
| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `admin123` (PIN `1234`) | `ADMINISTRADOR` |
| `confianza` | `confianza123` | `EMPLEADO_CONFIANZA` |
| `empleado` | `empleado123` | `EMPLEADO` |

## Integración y API
- **Navegación:** barra superior (`F3` Producto / `F4` Inventario), modo Claro/Oscuro y recarga compartida entre módulos.
- **Rutas principales:** `/api/health`, `/api/auth`, `/api/catalogos`, `/api/productos`, `/api/departamentos`, `/api/promociones`, `/api/inventario`, `/api/integracion`, `/api/auditoria/corte-anual`.
