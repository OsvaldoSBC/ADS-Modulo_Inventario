-- ============================================================
-- MODULO DE INTEGRACION (prefijo int_)
-- ------------------------------------------------------------
-- Es la UNICA puerta por donde los modulos producto, inventario y credito
-- ven datos de otros equipos (usuarios, sucursales, clientes, ventas, compras,
-- caja). Ningun modulo propio apunta a tablas ajenas; solo a int_*.
--
-- Hoy son tablas "stub" con datos de prueba. Cuando se conozca el esquema real
-- de otro equipo, basta con reemplazar la tabla int_X por una VISTA con las
-- mismas columnas (ver docs/integracion.md) sin tocar el resto.
--
-- Reglas:
--  * Ningun modulo propio define FOREIGN KEY hacia int_* (una vista no las admite).
--    La integridad se valida con db/integracion/verificar_integridad.sql
--    y en el backend.
--  * Los tipos de las claves son el contrato: no cambiarlos sin avisar.
--  * Las columnas ENUM ajenas se exponen como VARCHAR para no acoplarse a sus valores.
-- ============================================================

CREATE TABLE IF NOT EXISTS int_sucursal (
    id_sucursal INT NOT NULL,
    codigo VARCHAR(20) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    es_matriz TINYINT(1) NOT NULL DEFAULT 0,
    activa TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_sucursal)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_usuario (
    id_usuario INT NOT NULL,
    id_sucursal_principal INT NULL,
    nombre VARCHAR(100) NOT NULL,
    usuario VARCHAR(50) NOT NULL,
    rol VARCHAR(30) NOT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_cliente (
    id_cliente BIGINT NOT NULL,
    codigo VARCHAR(30) NOT NULL,
    nombre_completo VARCHAR(160) NOT NULL,
    rfc VARCHAR(20) NULL,
    telefono VARCHAR(20) NULL,
    email VARCHAR(120) NULL,
    direccion VARCHAR(300) NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_cliente)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_caja_turno (
    id_turno BIGINT NOT NULL,
    id_sucursal INT NOT NULL,
    id_usuario_cajero INT NOT NULL,
    caja_numero VARCHAR(20) NOT NULL,
    fecha_apertura DATETIME NOT NULL,
    fecha_cierre DATETIME NULL,
    estado VARCHAR(20) NOT NULL,
    PRIMARY KEY (id_turno)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_forma_pago (
    id_forma_pago INT NOT NULL,
    nombre VARCHAR(40) NOT NULL,
    habilitada TINYINT(1) NOT NULL DEFAULT 1,
    comision_porcentaje DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    PRIMARY KEY (id_forma_pago)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_venta (
    id_venta INT NOT NULL,
    id_sucursal INT NOT NULL,
    id_turno BIGINT NULL,
    id_cliente BIGINT NULL,
    id_usuario INT NOT NULL,
    folio INT NOT NULL,
    fecha_hora DATETIME NOT NULL,
    tipo_venta VARCHAR(20) NOT NULL,   -- CONTADO | CREDITO | APARTADO
    estado VARCHAR(20) NOT NULL,       -- COMPLETADA | PENDIENTE | CANCELADA
    total DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (id_venta),
    KEY idx_int_venta_cliente (id_cliente),
    KEY idx_int_venta_fecha (fecha_hora)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_detalle_venta (
    id_detalle_venta INT NOT NULL,
    id_venta INT NOT NULL,
    id_producto INT NOT NULL,          -- producto.id_producto (modulo producto)
    id_presentacion BIGINT NULL,       -- presentacion_producto.id_presentacion
    cantidad DECIMAL(10,3) NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    importe DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (id_detalle_venta),
    KEY idx_int_dv_venta (id_venta),
    KEY idx_int_dv_producto (id_producto)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_orden_compra (
    id_orden_compra INT NOT NULL,
    id_sucursal INT NULL,
    numero INT NOT NULL,
    id_proveedor INT NOT NULL,         -- proveedor.id_proveedor (modulo producto)
    id_usuario INT NOT NULL,
    estado VARCHAR(20) NOT NULL,       -- BORRADOR | ENVIADA | RECIBIDA | CANCELADA
    fecha_creacion DATETIME NOT NULL,
    fecha_recepcion DATETIME NULL,
    total DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (id_orden_compra)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_detalle_orden_compra (
    id_detalle_orden_compra INT NOT NULL,
    id_orden_compra INT NOT NULL,
    id_producto INT NOT NULL,
    cantidad DECIMAL(10,3) NOT NULL,
    precio_compra DECIMAL(10,2) NOT NULL,
    importe DECIMAL(10,2) NOT NULL,
    PRIMARY KEY (id_detalle_orden_compra),
    KEY idx_int_doc_orden (id_orden_compra),
    KEY idx_int_doc_producto (id_producto)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
