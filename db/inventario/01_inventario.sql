-- ============================================================
-- MODULO INVENTARIO (fuente: inventario.sql, unificado)
-- Convencion id_<tabla>. Usa producto y proveedor del modulo producto
-- (id_producto INT, id_proveedor INT). Usuario y sucursal son externos (int_*).
-- inventario_stock es la unica fuente de existencia/minimo/maximo.
-- ============================================================

CREATE TABLE IF NOT EXISTS almacen (
    id_almacen INT NOT NULL AUTO_INCREMENT,
    id_sucursal INT NOT NULL COMMENT 'Ref. int_sucursal',
    codigo VARCHAR(20) NOT NULL,
    nombre VARCHAR(100) NOT NULL,
    permite_venta_pos TINYINT(1) NOT NULL DEFAULT 1,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_almacen),
    UNIQUE KEY uk_alm_codigo (codigo),
    KEY idx_alm_sucursal (id_sucursal)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inventario_stock (
    id_inventario_stock BIGINT NOT NULL AUTO_INCREMENT,
    id_producto INT NOT NULL,
    id_almacen INT NOT NULL,
    cantidad_existencia DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    minimo DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    maximo DECIMAL(12,3) NOT NULL DEFAULT 0.000,
    costo_promedio DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
    fecha_ultimo_movimiento TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (id_inventario_stock),
    UNIQUE KEY uk_inv_producto_almacen (id_producto, id_almacen),
    KEY idx_inv_almacen (id_almacen),
    CONSTRAINT fk_inv_producto
        FOREIGN KEY (id_producto) REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_inv_almacen
        FOREIGN KEY (id_almacen) REFERENCES almacen (id_almacen)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_inv_no_negativo CHECK (cantidad_existencia >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lote_inventario (
    id_lote BIGINT NOT NULL AUTO_INCREMENT,
    id_inventario_stock BIGINT NOT NULL,
    id_producto INT NOT NULL,
    id_almacen INT NOT NULL,
    id_proveedor INT NULL,
    codigo VARCHAR(60) NOT NULL,
    fecha_ingreso DATE NOT NULL,
    fecha_caducidad DATE NULL,
    cantidad_inicial DECIMAL(12,3) NOT NULL,
    cantidad_actual DECIMAL(12,3) NOT NULL,
    costo_unitario DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
    estado ENUM('ACTIVO', 'AGOTADO', 'CADUCADO', 'BLOQUEADO') NOT NULL DEFAULT 'ACTIVO',
    PRIMARY KEY (id_lote),
    UNIQUE KEY uk_lote_codigo_almacen (id_producto, id_almacen, codigo),
    KEY idx_lote_inv (id_inventario_stock),
    KEY idx_lote_almacen (id_almacen),
    KEY idx_lote_proveedor (id_proveedor),
    KEY idx_lote_peps_caducidad (id_producto, id_almacen, estado, fecha_caducidad, fecha_ingreso),
    CONSTRAINT fk_lote_inventariostock
        FOREIGN KEY (id_inventario_stock) REFERENCES inventario_stock (id_inventario_stock)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_lote_producto
        FOREIGN KEY (id_producto) REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_lote_almacen
        FOREIGN KEY (id_almacen) REFERENCES almacen (id_almacen)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_lote_proveedor
        FOREIGN KEY (id_proveedor) REFERENCES proveedor (id_proveedor)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT chk_lote_no_negativo CHECK (cantidad_actual >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS movimiento_inventario (
    id_movimiento BIGINT NOT NULL AUTO_INCREMENT,
    id_inventario_stock BIGINT NOT NULL,
    id_producto INT NOT NULL,
    id_almacen INT NOT NULL,
    id_lote BIGINT NULL,
    id_usuario INT NOT NULL COMMENT 'Ref. int_usuario',
    tipo ENUM(
        'ENTRADA_COMPRA',
        'SALIDA_VENTA',
        'AJUSTE_ENTRADA',
        'AJUSTE_SALIDA',
        'MERMA',
        'TRASPASO_ENTRADA',
        'TRASPASO_SALIDA',
        'CONTEO_FISICO'
    ) NOT NULL,
    naturaleza ENUM('ENTRADA', 'SALIDA') NOT NULL,
    cantidad DECIMAL(12,3) NOT NULL,
    existencia_anterior DECIMAL(12,3) NOT NULL,
    existencia_posterior DECIMAL(12,3) NOT NULL,
    costo_unitario DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
    motivo VARCHAR(255) NULL,
    referencia_tipo VARCHAR(40) NULL,
    referencia_id BIGINT NULL,
    fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_movimiento),
    KEY idx_mov_inv (id_inventario_stock),
    KEY idx_mov_almacen (id_almacen),
    KEY idx_mov_lote (id_lote),
    KEY idx_mov_usuario (id_usuario),
    KEY idx_mov_kardex_fecha (id_producto, id_almacen, fecha),
    CONSTRAINT fk_mov_inventariostock
        FOREIGN KEY (id_inventario_stock) REFERENCES inventario_stock (id_inventario_stock)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_mov_producto
        FOREIGN KEY (id_producto) REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_mov_almacen
        FOREIGN KEY (id_almacen) REFERENCES almacen (id_almacen)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_mov_lote
        FOREIGN KEY (id_lote) REFERENCES lote_inventario (id_lote)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS alerta_inventario (
    id_alerta BIGINT NOT NULL AUTO_INCREMENT,
    id_inventario_stock BIGINT NOT NULL,
    id_lote BIGINT NULL,
    tipo ENUM('STOCK_MINIMO', 'PROXIMO_CADUCAR', 'LOTE_CADUCADO') NOT NULL,
    mensaje VARCHAR(255) NOT NULL,
    atendida TINYINT(1) NOT NULL DEFAULT 0,
    fecha_generacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_alerta),
    KEY idx_ale_inv (id_inventario_stock),
    KEY idx_ale_lote (id_lote),
    CONSTRAINT fk_alerta_inventariostock
        FOREIGN KEY (id_inventario_stock) REFERENCES inventario_stock (id_inventario_stock)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_alerta_lote
        FOREIGN KEY (id_lote) REFERENCES lote_inventario (id_lote)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ajuste_merma_inventario (
    id_ajuste BIGINT NOT NULL AUTO_INCREMENT,
    id_almacen INT NOT NULL,
    id_usuario_solicita INT NOT NULL COMMENT 'Ref. int_usuario',
    id_usuario_autoriza INT NULL COMMENT 'Ref. int_usuario',
    folio VARCHAR(30) NOT NULL,
    tipo ENUM('ENTRADA_MANUAL', 'SALIDA_MANUAL', 'MERMA') NOT NULL,
    motivo VARCHAR(255) NOT NULL,
    estado ENUM('PENDIENTE', 'AUTORIZADO', 'CANCELADO') NOT NULL DEFAULT 'PENDIENTE',
    fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_ajuste),
    UNIQUE KEY uk_aju_folio (folio),
    KEY idx_aju_almacen (id_almacen),
    KEY idx_aju_usu_solicita (id_usuario_solicita),
    KEY idx_aju_usu_autoriza (id_usuario_autoriza),
    CONSTRAINT fk_ajuste_almacen
        FOREIGN KEY (id_almacen) REFERENCES almacen (id_almacen)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS detalle_ajuste_merma (
    id_detalle_ajuste BIGINT NOT NULL AUTO_INCREMENT,
    id_ajuste BIGINT NOT NULL,
    id_producto INT NOT NULL,
    id_lote BIGINT NULL,
    cantidad DECIMAL(12,3) NOT NULL,
    costo_unitario DECIMAL(12,4) NOT NULL DEFAULT 0.0000,
    PRIMARY KEY (id_detalle_ajuste),
    KEY idx_daj_ajuste (id_ajuste),
    KEY idx_daj_producto (id_producto),
    KEY idx_daj_lote (id_lote),
    CONSTRAINT fk_det_ajuste
        FOREIGN KEY (id_ajuste) REFERENCES ajuste_merma_inventario (id_ajuste)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_det_ajuste_prod
        FOREIGN KEY (id_producto) REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_det_ajuste_lote
        FOREIGN KEY (id_lote) REFERENCES lote_inventario (id_lote)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS traspaso_almacen (
    id_traspaso BIGINT NOT NULL AUTO_INCREMENT,
    id_almacen_origen INT NOT NULL,
    id_almacen_destino INT NOT NULL,
    id_usuario_envia INT NOT NULL COMMENT 'Ref. int_usuario',
    id_usuario_recibe INT NULL COMMENT 'Ref. int_usuario',
    folio VARCHAR(30) NOT NULL,
    estado ENUM('EN_TRANSITO', 'RECIBIDO', 'CANCELADO') NOT NULL DEFAULT 'EN_TRANSITO',
    fecha_envio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_recepcion TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (id_traspaso),
    UNIQUE KEY uk_tra_folio (folio),
    KEY idx_tra_alm_origen (id_almacen_origen),
    KEY idx_tra_alm_destino (id_almacen_destino),
    KEY idx_tra_usu_envia (id_usuario_envia),
    KEY idx_tra_usu_recibe (id_usuario_recibe),
    CONSTRAINT fk_traspaso_alm_origen
        FOREIGN KEY (id_almacen_origen) REFERENCES almacen (id_almacen)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_traspaso_alm_destino
        FOREIGN KEY (id_almacen_destino) REFERENCES almacen (id_almacen)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_traspaso_almacenes_distintos CHECK (id_almacen_origen <> id_almacen_destino)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS detalle_traspaso (
    id_detalle_traspaso BIGINT NOT NULL AUTO_INCREMENT,
    id_traspaso BIGINT NOT NULL,
    id_producto INT NOT NULL,
    id_lote_origen BIGINT NULL,
    cantidad_enviada DECIMAL(12,3) NOT NULL,
    cantidad_recibida DECIMAL(12,3) NULL,
    PRIMARY KEY (id_detalle_traspaso),
    KEY idx_dtr_traspaso (id_traspaso),
    KEY idx_dtr_producto (id_producto),
    KEY idx_dtr_lote (id_lote_origen),
    CONSTRAINT fk_det_traspaso
        FOREIGN KEY (id_traspaso) REFERENCES traspaso_almacen (id_traspaso)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_det_traspaso_prod
        FOREIGN KEY (id_producto) REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_det_traspaso_lote
        FOREIGN KEY (id_lote_origen) REFERENCES lote_inventario (id_lote)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS conteo_fisico (
    id_conteo BIGINT NOT NULL AUTO_INCREMENT,
    id_almacen INT NOT NULL,
    id_usuario_responsable INT NOT NULL COMMENT 'Ref. int_usuario',
    folio VARCHAR(30) NOT NULL,
    estado ENUM('ABIERTO', 'CERRADO', 'CANCELADO') NOT NULL DEFAULT 'ABIERTO',
    fecha_inicio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_cierre TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (id_conteo),
    UNIQUE KEY uk_con_folio (folio),
    KEY idx_con_almacen (id_almacen),
    KEY idx_con_usuario (id_usuario_responsable),
    CONSTRAINT fk_conteo_almacen
        FOREIGN KEY (id_almacen) REFERENCES almacen (id_almacen)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS detalle_conteo_fisico (
    id_detalle_conteo BIGINT NOT NULL AUTO_INCREMENT,
    id_conteo BIGINT NOT NULL,
    id_producto INT NOT NULL,
    id_lote BIGINT NULL,
    existencia_teorica DECIMAL(12,3) NOT NULL,
    existencia_contada DECIMAL(12,3) NOT NULL,
    diferencia DECIMAL(12,3) NOT NULL,
    PRIMARY KEY (id_detalle_conteo),
    KEY idx_dco_conteo (id_conteo),
    KEY idx_dco_producto (id_producto),
    KEY idx_dco_lote (id_lote),
    CONSTRAINT fk_det_conteo
        FOREIGN KEY (id_conteo) REFERENCES conteo_fisico (id_conteo)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_det_conteo_prod
        FOREIGN KEY (id_producto) REFERENCES producto (id_producto)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_det_conteo_lote
        FOREIGN KEY (id_lote) REFERENCES lote_inventario (id_lote)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

