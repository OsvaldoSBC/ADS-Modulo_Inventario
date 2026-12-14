-- ============================================================================
-- MODULO DE INTEGRACION (prefijo int_) — Basado en ABARROTEC UNIFICADO v2.3
-- ----------------------------------------------------------------------------
-- UNICA puerta por donde producto, inventario y credito leen datos externos
-- (sucursal, usuario, caja_turno, forma_pago, cliente, venta, detalle_venta).
--
-- Reglas:
--  * Ningun modulo propio define FOREIGN KEY hacia int_* (las vistas no las admiten).
--    La integridad se valida con db/integracion/verificar_integridad.sql y el backend.
--  * Los tipos de clave son el contrato estable. No cambiarlos sin avisar al equipo.
--  * Cuando se conozca el esquema real de otro equipo, reemplazar la tabla por VIEW.
-- ============================================================================
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS int_sucursal (
    id_sucursal INT NOT NULL,
    codigo VARCHAR(20) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    es_matriz TINYINT(1) NOT NULL DEFAULT 0,
    activa TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_sucursal),
    UNIQUE KEY uq_int_sucursal_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_usuario (
    id_usuario INT NOT NULL,
    id_sucursal_principal INT NOT NULL,
    nombre_completo VARCHAR(120) NOT NULL,
    username VARCHAR(50) NOT NULL,
    rol VARCHAR(30) NOT NULL, -- ADMINISTRADOR | EMPLEADO_CONFIANZA | EMPLEADO
    activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_usuario),
    UNIQUE KEY uq_int_usuario_username (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_caja_turno (
    id_turno BIGINT NOT NULL,
    id_sucursal INT NOT NULL,
    id_usuario_empleado INT NOT NULL,
    caja_numero VARCHAR(20) NOT NULL,
    fondo_inicial DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    efectivo_esperado DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    total_ventas_credito DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    fecha_apertura DATETIME NOT NULL,
    fecha_cierre DATETIME NULL DEFAULT NULL,
    estado VARCHAR(20) NOT NULL, -- ABIERTA | CERRADA | ARQUEADA
    PRIMARY KEY (id_turno)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_forma_pago (
    id_forma_pago INT NOT NULL,
    codigo VARCHAR(20) NOT NULL,
    nombre VARCHAR(40) NOT NULL,
    afecta_efectivo_caja TINYINT(1) NOT NULL DEFAULT 0,
    requiere_referencia TINYINT(1) NOT NULL DEFAULT 0,
    comision_porcentaje DECIMAL(5,2) NOT NULL DEFAULT 0.00,
    habilitada TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_forma_pago),
    UNIQUE KEY uq_int_forma_pago_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_cliente (
    id_cliente BIGINT NOT NULL,
    codigo VARCHAR(30) NOT NULL,
    tipo VARCHAR(20) NOT NULL, -- FISICA | MORAL | PUBLICO_GENERAL
    nombre_completo VARCHAR(160) NOT NULL,
    rfc VARCHAR(20) NULL DEFAULT NULL,
    telefono_principal VARCHAR(20) NULL DEFAULT NULL,
    email VARCHAR(120) NULL DEFAULT NULL,
    direccion_completa VARCHAR(300) NULL DEFAULT NULL,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_cliente),
    UNIQUE KEY uq_int_cliente_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_venta (
    id_venta BIGINT NOT NULL,
    id_sucursal INT NOT NULL,
    id_almacen INT NOT NULL COMMENT 'Ref. almacen.id_almacen (modulo inventario)',
    id_turno BIGINT NOT NULL,
    id_cliente BIGINT NULL DEFAULT NULL,
    id_usuario_empleado INT NOT NULL,
    folio VARCHAR(30) NOT NULL,
    fecha_hora DATETIME NOT NULL,
    tipo_venta VARCHAR(20) NOT NULL, -- CONTADO | CREDITO | MIXTO
    estado VARCHAR(20) NOT NULL,     -- COMPLETADA | PENDIENTE | CANCELADA
    estado_entrega VARCHAR(20) NOT NULL DEFAULT 'SURTIDA',
    subtotal DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    impuestos DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    es_credito TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (id_venta),
    UNIQUE KEY uq_int_venta_folio (folio),
    KEY idx_int_venta_cliente (id_cliente),
    KEY idx_int_venta_fecha (fecha_hora)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS int_detalle_venta (
    id_detalle_venta BIGINT NOT NULL,
    id_venta BIGINT NOT NULL,
    id_producto BIGINT NOT NULL COMMENT 'Ref. producto.id_producto (modulo producto)',
    cantidad DECIMAL(12,3) NOT NULL,
    precio_unitario DECIMAL(12,2) NOT NULL,
    costo_unitario DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    impuesto_importe DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    importe DECIMAL(12,2) NOT NULL,
    es_promocion TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (id_detalle_venta),
    KEY idx_int_dv_venta (id_venta),
    KEY idx_int_dv_producto (id_producto)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tabla auxiliar local para autenticacion (RNF2) y PIN de administrador (msj22).
-- Mantiene intacto el contrato minimo de int_usuario.
CREATE TABLE IF NOT EXISTS int_usuario_auth (
    id_usuario INT NOT NULL,
    contrasena_hash VARCHAR(255) NOT NULL,
    pin_autorizacion_hash VARCHAR(255) NULL DEFAULT NULL,
    PRIMARY KEY (id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

