-- ============================================================================
-- MODULO DE INVENTARIO (fuente: 00_ABARROTEC_UNIFICADO_v2.3.sql, 9 tablas)
-- Usa producto y proveedor del modulo producto. Sin FK hacia int_*.
-- inventario_stock es la unica fuente de stock_actual/stock_minimo/stock_maximo.
-- ============================================================================
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS almacen (
    id_almacen INT NOT NULL AUTO_INCREMENT,
    id_sucursal INT NOT NULL COMMENT 'Ref. int_sucursal',
    codigo VARCHAR(20) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    ubicacion VARCHAR(200) NULL DEFAULT NULL,
    permite_venta_pos TINYINT(1) NOT NULL DEFAULT 1,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_almacen),
    UNIQUE KEY uq_almacen_codigo (codigo),
    KEY idx_almacen_sucursal (id_sucursal)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventario_stock (
    id_inventario BIGINT NOT NULL AUTO_INCREMENT,
    id_producto BIGINT NOT NULL,
    id_almacen INT NOT NULL,
    stock_actual DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    stock_minimo DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    stock_maximo DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    costo_promedio DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
    ultima_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id_inventario),
    UNIQUE KEY uq_inv_prod_alm (id_producto, id_almacen),
    KEY idx_inv_almacen (id_almacen),
    CONSTRAINT chk_stock_no_negativo CHECK (stock_actual >= 0),
    CONSTRAINT chk_min_max_valido CHECK (stock_minimo >= 0 AND (stock_maximo = 0 OR stock_maximo >= stock_minimo)),
    CONSTRAINT fk_inventario_stock_id_producto FOREIGN KEY (id_producto) REFERENCES producto (id_producto) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_inventario_stock_id_almacen FOREIGN KEY (id_almacen) REFERENCES almacen (id_almacen) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lote_inventario (
    id_lote BIGINT NOT NULL AUTO_INCREMENT,
    id_inventario BIGINT NOT NULL,
    id_producto BIGINT NOT NULL,
    id_almacen INT NOT NULL,
    id_proveedor INT NULL DEFAULT NULL,
    numero_lote VARCHAR(60) NOT NULL,
    fecha_ingreso DATE NOT NULL,
    fecha_caducidad DATE NULL DEFAULT NULL,
    cantidad_inicial DECIMAL(12,3) NOT NULL,
    cantidad_restante DECIMAL(12,3) NOT NULL,
    costo_unitario DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
    estatus ENUM('VIGENTE','POR_VENCER','CADUCADO','AGOTADO','BLOQUEADO') NOT NULL DEFAULT 'VIGENTE',
    PRIMARY KEY (id_lote),
    UNIQUE KEY uq_lote_prod_alm_num (id_producto, id_almacen, numero_lote),
    KEY idx_lote_peps (id_producto, id_almacen, estatus, fecha_caducidad, fecha_ingreso),
    CONSTRAINT chk_lote_cant_pos CHECK (cantidad_inicial > 0 AND cantidad_restante >= 0),
    CONSTRAINT fk_lote_inventario_id_inventario FOREIGN KEY (id_inventario) REFERENCES inventario_stock (id_inventario) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_lote_inventario_id_producto FOREIGN KEY (id_producto) REFERENCES producto (id_producto) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_lote_inventario_id_almacen FOREIGN KEY (id_almacen) REFERENCES almacen (id_almacen) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_lote_inventario_id_proveedor FOREIGN KEY (id_proveedor) REFERENCES proveedor (id_proveedor) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS movimiento_inventario (
    id_movimiento BIGINT NOT NULL AUTO_INCREMENT,
    id_inventario BIGINT NOT NULL,
    id_producto BIGINT NOT NULL,
    id_almacen INT NOT NULL,
    id_lote BIGINT NULL DEFAULT NULL,
    id_usuario INT NOT NULL COMMENT 'Ref. int_usuario',
    tipo_movimiento ENUM('ENTRADA_STOCK','SALIDA_VENTA','AJUSTE_ENTRADA','AJUSTE_SALIDA','CONTEO_FISICO','MERMA','DANADO_PROVEEDOR','TRASPASO_SALIDA','TRASPASO_ENTRADA') NOT NULL,
    naturaleza ENUM('ENTRADA','SALIDA') NOT NULL,
    cantidad DECIMAL(12,3) NOT NULL,
    stock_anterior DECIMAL(12,3) NOT NULL,
    stock_nuevo DECIMAL(12,3) NOT NULL,
    costo_unitario DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
    importe_total DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    es_salida_kit TINYINT(1) NOT NULL DEFAULT 0,
    motivo VARCHAR(255) NOT NULL,
    referencia_tipo VARCHAR(40) NULL DEFAULT NULL,
    referencia_id BIGINT NULL DEFAULT NULL,
    fecha_movimiento TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_movimiento),
    KEY idx_mov_kardex (id_producto, id_almacen, fecha_movimiento),
    KEY idx_mov_fecha (fecha_movimiento),
    CONSTRAINT chk_mov_cant_pos CHECK (cantidad > 0),
    CONSTRAINT chk_mov_stocks_no_neg CHECK (stock_anterior >= 0 AND stock_nuevo >= 0),
    CONSTRAINT fk_movimiento_inventario_id_inventario FOREIGN KEY (id_inventario) REFERENCES inventario_stock (id_inventario) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_movimiento_inventario_id_producto FOREIGN KEY (id_producto) REFERENCES producto (id_producto) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_movimiento_inventario_id_almacen FOREIGN KEY (id_almacen) REFERENCES almacen (id_almacen) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_movimiento_inventario_id_lote FOREIGN KEY (id_lote) REFERENCES lote_inventario (id_lote) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS alerta_inventario (
    id_alerta BIGINT NOT NULL AUTO_INCREMENT,
    id_inventario BIGINT NOT NULL,
    id_lote BIGINT NULL DEFAULT NULL,
    tipo_alerta ENUM('STOCK_MINIMO','PROXIMO_CADUCAR','LOTE_CADUCADO') NOT NULL,
    mensaje VARCHAR(255) NOT NULL,
    atendida TINYINT(1) NOT NULL DEFAULT 0,
    fecha_generacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_atencion TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (id_alerta),
    KEY idx_alerta_pendiente (atendida, tipo_alerta),
    CONSTRAINT fk_alerta_inventario_id_inventario FOREIGN KEY (id_inventario) REFERENCES inventario_stock (id_inventario) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_alerta_inventario_id_lote FOREIGN KEY (id_lote) REFERENCES lote_inventario (id_lote) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ajuste_inventario (
    id_ajuste BIGINT NOT NULL AUTO_INCREMENT,
    id_almacen INT NOT NULL,
    id_usuario_admin INT NOT NULL COMMENT 'Ref. int_usuario',
    folio VARCHAR(30) NOT NULL,
    tipo_ajuste ENUM('ENTRADA','SALIDA','CONTEO_FISICO','MERMA','DANADO_PROVEEDOR') NOT NULL,
    motivo VARCHAR(255) NOT NULL,
    estado ENUM('APLICADO','CANCELADO') NOT NULL DEFAULT 'APLICADO',
    fecha_ajuste TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_ajuste),
    UNIQUE KEY uq_ajuste_inventario_folio (folio),
    KEY idx_ajuste_almacen (id_almacen),
    CONSTRAINT fk_ajuste_inventario_id_almacen FOREIGN KEY (id_almacen) REFERENCES almacen (id_almacen) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS detalle_ajuste_inventario (
    id_detalle_ajuste BIGINT NOT NULL AUTO_INCREMENT,
    id_ajuste BIGINT NOT NULL,
    id_producto BIGINT NOT NULL,
    id_lote BIGINT NULL DEFAULT NULL,
    existencia_anterior DECIMAL(12,3) NOT NULL,
    cantidad_ajustada DECIMAL(12,3) NOT NULL,
    existencia_nueva DECIMAL(12,3) NOT NULL,
    costo_unitario DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
    PRIMARY KEY (id_detalle_ajuste),
    KEY idx_daj_ajuste (id_ajuste),
    KEY idx_daj_producto (id_producto),
    CONSTRAINT chk_daj_cant_pos CHECK (cantidad_ajustada > 0 AND existencia_nueva >= 0),
    CONSTRAINT fk_detalle_ajuste_inventario_id_ajuste FOREIGN KEY (id_ajuste) REFERENCES ajuste_inventario (id_ajuste) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_detalle_ajuste_inventario_id_producto FOREIGN KEY (id_producto) REFERENCES producto (id_producto) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_detalle_ajuste_inventario_id_lote FOREIGN KEY (id_lote) REFERENCES lote_inventario (id_lote) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS traspaso_almacen (
    id_traspaso BIGINT NOT NULL AUTO_INCREMENT,
    id_almacen_origen INT NOT NULL,
    id_almacen_destino INT NOT NULL,
    id_usuario_admin INT NOT NULL COMMENT 'Ref. int_usuario',
    folio VARCHAR(30) NOT NULL,
    observaciones VARCHAR(255) NULL DEFAULT NULL,
    estado ENUM('EN_TRANSITO','COMPLETADO','CANCELADO') NOT NULL DEFAULT 'COMPLETADO',
    fecha_traspaso TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_traspaso),
    UNIQUE KEY uq_traspaso_almacen_folio (folio),
    KEY idx_trasp_origen (id_almacen_origen),
    KEY idx_trasp_destino (id_almacen_destino),
    CONSTRAINT chk_traspaso_distinto CHECK (id_almacen_origen <> id_almacen_destino),
    CONSTRAINT fk_traspaso_almacen_id_almacen_origen FOREIGN KEY (id_almacen_origen) REFERENCES almacen (id_almacen) ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_traspaso_almacen_id_almacen_destino FOREIGN KEY (id_almacen_destino) REFERENCES almacen (id_almacen) ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS detalle_traspaso (
    id_detalle_traspaso BIGINT NOT NULL AUTO_INCREMENT,
    id_traspaso BIGINT NOT NULL,
    id_producto BIGINT NOT NULL,
    id_lote_origen BIGINT NULL DEFAULT NULL,
    cantidad DECIMAL(12,3) NOT NULL,
    PRIMARY KEY (id_detalle_traspaso),
    KEY idx_dtr_traspaso (id_traspaso),
    CONSTRAINT chk_dtr_cant_pos CHECK (cantidad > 0),
    CONSTRAINT fk_detalle_traspaso_id_traspaso FOREIGN KEY (id_traspaso) REFERENCES traspaso_almacen (id_traspaso) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_detalle_traspaso_id_producto FOREIGN KEY (id_producto) REFERENCES producto (id_producto) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_detalle_traspaso_id_lote_origen FOREIGN KEY (id_lote_origen) REFERENCES lote_inventario (id_lote) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$
DROP TRIGGER IF EXISTS trg_mov_inv_no_update$$
CREATE TRIGGER trg_mov_inv_no_update BEFORE UPDATE ON movimiento_inventario FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'MI-RN1: Prohibido modificar registros historicos de la bitacora (Kardex).';
END$$

DROP TRIGGER IF EXISTS trg_mov_inv_no_delete$$
CREATE TRIGGER trg_mov_inv_no_delete BEFORE DELETE ON movimiento_inventario FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'MI-RN1: Prohibido eliminar registros historicos de la bitacora (Kardex).';
END$$

DROP TRIGGER IF EXISTS trg_lote_no_caducado_insert$$
CREATE TRIGGER trg_lote_no_caducado_insert BEFORE INSERT ON lote_inventario FOR EACH ROW
BEGIN
    IF NEW.fecha_caducidad IS NOT NULL AND NEW.fecha_caducidad <= CURDATE() THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'MI-RN7 (msj6): No se permite registrar entradas de lotes con fecha caducada.';
    END IF;
END$$
DELIMITER ;

-- Semillas obligatorias del modulo inventario (Ref. int_sucursal = 1)
INSERT IGNORE INTO almacen (id_almacen, id_sucursal, codigo, nombre, permite_venta_pos, activo)
VALUES
  (1, 1, 'ALM-MOST', 'Mostrador / Piso de Venta', 1, 1),
  (2, 1, 'ALM-BOD',  'Bodega Principal', 0, 1);
