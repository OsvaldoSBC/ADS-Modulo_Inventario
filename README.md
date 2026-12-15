# Abarrotec · Módulo de Producto

Sistema web de gestión de catálogo, tarifas y promociones desarrollado con React 18, Node.js + Express 5.3 y MySQL 8.

## Alcance
- **Módulo de Producto** (`MP-CU10`–`MP-CU19`).
- **Control de acceso por roles (RBAC)** (`ADMINISTRADOR`, `EMPLEADO_CONFIANZA`, `EMPLEADO`).
- **Capa de integración (`int_*`)** desacoplada para conectar con el resto de módulos.
- Las tablas de **Inventario** se sincronizan automáticamente al registrar o importar productos con control de existencias.

## Funcionalidades
- Alta, modificación auditada y baja lógica o física de productos (`MP-CU10`).
- Administración de departamentos con reasignación automática a `- Sin Departamento -` (`MP-CU11`).
- Promociones por rango de cantidad y fechas de vigencia (`MP-CU12`).
- Importación masiva desde Excel (`.xlsx`) en dos pasos (`MP-CU13`).
- Consulta de catálogo con comodín `%`, cálculo de kits (`F2`) y ocultamiento de costos al Empleado (`MP-CU14`).
- Exportación de catálogo a `.xlsx` y `.csv` (`MP-CU15`).
- Historial de ventas por producto en ventas completadas (`MP-CU16`).
- Generación de etiquetas PDF de códigos de barras prefijo `290` para impresoras térmicas de 58 mm, 80 mm o cenefa (`MP-CU17`).
- Actualización masiva de precios con comparativa previa y autorización por PIN (`MP-CU18`).
- Lista comercial de precios en PDF y Excel sin exposición de costos (`MP-CU19`).

## Estructura
```
db/           Esquemas SQL y capa de integración (int_*)
backend/      API REST MVC (Express 5.3 + MySQL)
frontend/     Interfaz web (React 18 + Vite)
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
C:\xampp\mysql\bin\mysql.exe -u root -e "DROP DATABASE IF EXISTS abarrotec_producto; CREATE DATABASE abarrotec_producto CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
C:\xampp\mysql\bin\mysql.exe -u root abarrotec_producto < db\integracion\01_int_tablas.sql
C:\xampp\mysql\bin\mysql.exe -u root abarrotec_producto < db\producto\01_producto.sql
C:\xampp\mysql\bin\mysql.exe -u root abarrotec_producto < db\inventario\01_inventario.sql
C:\xampp\mysql\bin\mysql.exe -u root abarrotec_producto < db\integracion\02_int_datos_prueba.sql
C:\xampp\mysql\bin\mysql.exe -u root abarrotec_producto < db\datos_prueba.sql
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

## API principal
- `/api/health`, `/api/auth`, `/api/catalogos`, `/api/productos`, `/api/departamentos`, `/api/promociones`, `/api/integracion`, `/api/auditoria/corte-anual`.
