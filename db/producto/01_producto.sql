-- ============================================================================
-- MODULO DE PRODUCTO (fuente: 00_ABARROTEC_UNIFICADO_v2.3.sql, 10 tablas)
-- Sin FK hacia tablas externas; usuarios se validan contra int_usuario.
-- ============================================================================
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS departamento (
    id_departamento INT NOT NULL AUTO_INCREMENT,
    id_departamento_padre INT NULL DEFAULT NULL,
    codigo VARCHAR(20) NOT NULL,
    nombre VARCHAR(80) NOT NULL,
    descripcion VARCHAR(255) NULL DEFAULT NULL,
    margen_utilidad_sugerido DECIMAL(5,2) NOT NULL DEFAULT 20.00,
    es_predeterminado TINYINT(1) NOT NULL DEFAULT 0,
    restringir_credito TINYINT(1) NOT NULL DEFAULT 0,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_departamento),
    UNIQUE KEY uq_departamento_codigo (codigo),
    UNIQUE KEY uq_departamento_nombre (nombre),
    KEY idx_depto_padre (id_departamento_padre),
    CONSTRAINT fk_departamento_id_departamento_padre FOREIGN KEY (id_departamento_padre) REFERENCES departamento (id_departamento) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS unidad_medida (
    id_unidad INT NOT NULL AUTO_INCREMENT,
    clave_sat VARCHAR(10) NULL DEFAULT NULL,
    codigo VARCHAR(15) NOT NULL,
    nombre VARCHAR(60) NOT NULL,
    permite_decimales TINYINT(1) NOT NULL DEFAULT 0,
    PRIMARY KEY (id_unidad),
    UNIQUE KEY uq_unidad_medida_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS impuesto (
    id_impuesto INT NOT NULL AUTO_INCREMENT,
    codigo VARCHAR(15) NOT NULL,
    nombre VARCHAR(80) NOT NULL,
    clave_sat VARCHAR(10) NULL DEFAULT NULL,
    tipo ENUM('TRASLADO','RETENCION','EXENTO') NOT NULL DEFAULT 'TRASLADO',
    tasa_o_cuota DECIMAL(8,6) NOT NULL DEFAULT 0.160000,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_impuesto),
    UNIQUE KEY uq_impuesto_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS proveedor (
    id_proveedor INT NOT NULL AUTO_INCREMENT,
    codigo VARCHAR(30) NOT NULL,
    nombre_comercial VARCHAR(120) NOT NULL,
    razon_social VARCHAR(150) NULL DEFAULT NULL,
    rfc VARCHAR(20) NULL DEFAULT NULL,
    representante_preventa VARCHAR(100) NULL DEFAULT NULL,
    telefono VARCHAR(30) NULL DEFAULT NULL,
    email VARCHAR(150) NULL DEFAULT NULL,
    dias_credito SMALLINT NOT NULL DEFAULT 0,
    acepta_cambios_danados TINYINT(1) NOT NULL DEFAULT 1,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_proveedor),
    UNIQUE KEY uq_proveedor_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS producto (
    id_producto BIGINT NOT NULL AUTO_INCREMENT,
    id_departamento INT NOT NULL,
    id_unidad_venta INT NOT NULL,
    id_proveedor_principal INT NULL DEFAULT NULL,
    id_impuesto INT NOT NULL,
    sku VARCHAR(50) NOT NULL,
    descripcion VARCHAR(180) NOT NULL,
    nombre_corto_ticket VARCHAR(40) NULL DEFAULT NULL,
    modalidad_venta ENUM('UNIDAD','GRANEL','KIT','SERVICIO') NOT NULL DEFAULT 'UNIDAD',
    precio_costo DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    porcentaje_ganancia DECIMAL(6,2) NOT NULL DEFAULT 20.00,
    regla_redondeo ENUM('SIN_REDONDEO','00','50','90') NOT NULL DEFAULT 'SIN_REDONDEO',
    precio_venta DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    precio_mayoreo DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    usa_inventario TINYINT(1) NOT NULL DEFAULT 1,
    maneja_lotes_caducidad TINYINT(1) NOT NULL DEFAULT 0,
    dias_alerta_caducidad SMALLINT NOT NULL DEFAULT 30,
    disponible_venta TINYINT(1) NOT NULL DEFAULT 1,
    requiere_mayoria_edad TINYINT(1) NOT NULL DEFAULT 0,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id_producto),
    UNIQUE KEY uq_producto_sku (sku),
    KEY idx_producto_descripcion (descripcion),
    KEY idx_producto_depto_activo (id_departamento, activo),
    KEY idx_producto_proveedor (id_proveedor_principal),
    CONSTRAINT chk_prod_costo_no_neg CHECK (precio_costo >= 0),
    CONSTRAINT chk_prod_venta_no_neg CHECK (precio_venta >= 0),
    CONSTRAINT chk_prod_dias_alerta CHECK (dias_alerta_caducidad >= 0),
    CONSTRAINT fk_producto_id_departamento FOREIGN KEY (id_departamento) REFERENCES departamento (id_departamento) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_producto_id_unidad_venta FOREIGN KEY (id_unidad_venta) REFERENCES unidad_medida (id_unidad) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_producto_id_proveedor_principal FOREIGN KEY (id_proveedor_principal) REFERENCES proveedor (id_proveedor) ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_producto_id_impuesto FOREIGN KEY (id_impuesto) REFERENCES impuesto (id_impuesto) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS codigo_barras_producto (
    id_codigo_barras BIGINT NOT NULL AUTO_INCREMENT,
    id_producto BIGINT NOT NULL,
    codigo VARCHAR(60) NOT NULL,
    tipo ENUM('EAN13','EAN8','UPC','CODE128','INTERNO_290') NOT NULL DEFAULT 'EAN13',
    factor_conversion DECIMAL(12,3) NOT NULL DEFAULT 1.000,
    es_principal TINYINT(1) NOT NULL DEFAULT 0,
    activo TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_codigo_barras),
    UNIQUE KEY uq_codigo_barras_producto_codigo (codigo),
    KEY idx_cb_producto (id_producto),
    CONSTRAINT chk_cb_factor_pos CHECK (factor_conversion > 0),
    CONSTRAINT fk_codigo_barras_producto_id_producto FOREIGN KEY (id_producto) REFERENCES producto (id_producto) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS producto_escala_mayoreo (
    id_escala BIGINT NOT NULL AUTO_INCREMENT,
    id_producto BIGINT NOT NULL,
    nivel TINYINT NOT NULL DEFAULT 1,
    cantidad_minima DECIMAL(12,3) NOT NULL,
    cantidad_maxima DECIMAL(12,3) NULL DEFAULT NULL,
    precio_unitario DECIMAL(12,2) NOT NULL,
    activa TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_escala),
    UNIQUE KEY uq_prod_escala_nivel (id_producto, nivel),
    CONSTRAINT chk_escala_nivel CHECK (nivel BETWEEN 1 AND 3),
    CONSTRAINT chk_escala_cant CHECK (cantidad_minima > 0 AND (cantidad_maxima IS NULL OR cantidad_maxima >= cantidad_minima)),
    CONSTRAINT fk_producto_escala_mayoreo_id_producto FOREIGN KEY (id_producto) REFERENCES producto (id_producto) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promocion_producto (
    id_promocion BIGINT NOT NULL AUTO_INCREMENT,
    id_producto BIGINT NOT NULL,
    id_usuario_crea INT NOT NULL COMMENT 'Ref. int_usuario',
    nombre_promocion VARCHAR(120) NOT NULL,
    cantidad_desde DECIMAL(12,3) NOT NULL,
    cantidad_hasta DECIMAL(12,3) NOT NULL,
    precio_promocional DECIMAL(12,2) NOT NULL,
    fecha_inicio DATE NOT NULL,
    fecha_fin DATE NOT NULL,
    autorizada_bajo_costo TINYINT(1) NOT NULL DEFAULT 0,
    activa TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_promocion),
    KEY idx_promo_prod_vigencia (id_producto, activa, fecha_inicio, fecha_fin),
    CONSTRAINT chk_promo_rango_cant CHECK (cantidad_desde > 0 AND cantidad_hasta >= cantidad_desde),
    CONSTRAINT chk_promo_rango_fecha CHECK (fecha_fin >= fecha_inicio),
    CONSTRAINT chk_promo_precio CHECK (precio_promocional >= 0),
    CONSTRAINT fk_promocion_producto_id_producto FOREIGN KEY (id_producto) REFERENCES producto (id_producto) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS producto_kit_componente (
    id_kit BIGINT NOT NULL AUTO_INCREMENT,
    id_producto_padre BIGINT NOT NULL,
    id_producto_componente BIGINT NOT NULL,
    cantidad_componente DECIMAL(12,3) NOT NULL DEFAULT 1.000,
    PRIMARY KEY (id_kit),
    UNIQUE KEY uq_kit_padre_comp (id_producto_padre, id_producto_componente),
    CONSTRAINT chk_kit_no_autoref CHECK (id_producto_padre <> id_producto_componente),
    CONSTRAINT chk_kit_cant_pos CHECK (cantidad_componente > 0),
    CONSTRAINT fk_producto_kit_componente_id_producto_padre FOREIGN KEY (id_producto_padre) REFERENCES producto (id_producto) ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_producto_kit_componente_id_producto_componente FOREIGN KEY (id_producto_componente) REFERENCES producto (id_producto) ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS historial_precio_costo (
    id_historial_precio BIGINT NOT NULL AUTO_INCREMENT,
    id_producto BIGINT NOT NULL,
    id_usuario INT NOT NULL COMMENT 'Ref. int_usuario',
    id_usuario_autoriza INT NULL DEFAULT NULL COMMENT 'Ref. int_usuario',
    origen_cambio ENUM('ALTA','EDICION_MANUAL','ACTUALIZACION_MASIVA','IMPORTACION_EXCEL','BAJA_LOGICA') NOT NULL DEFAULT 'EDICION_MANUAL',
    costo_anterior DECIMAL(12,2) NOT NULL,
    costo_nuevo DECIMAL(12,2) NOT NULL,
    precio_anterior DECIMAL(12,2) NOT NULL,
    precio_nuevo DECIMAL(12,2) NOT NULL,
    motivo VARCHAR(255) NOT NULL,
    fecha_cambio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_historial_precio),
    KEY idx_hpc_prod_fecha (id_producto, fecha_cambio),
    CONSTRAINT fk_historial_precio_costo_id_producto FOREIGN KEY (id_producto) REFERENCES producto (id_producto) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$
DROP TRIGGER IF EXISTS trg_hpc_no_update$$
CREATE TRIGGER trg_hpc_no_update BEFORE UPDATE ON historial_precio_costo FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'MP-RN23: Prohibido modificar registros del historial de precios y auditoria.';
END$$

DROP TRIGGER IF EXISTS trg_hpc_no_delete$$
CREATE TRIGGER trg_hpc_no_delete BEFORE DELETE ON historial_precio_costo FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'MP-RN23: Prohibido eliminar registros del historial de precios y auditoria.';
END$$

DROP TRIGGER IF EXISTS trg_depto_default_no_delete$$
CREATE TRIGGER trg_depto_default_no_delete BEFORE DELETE ON departamento FOR EACH ROW
BEGIN
    IF OLD.es_predeterminado = 1 THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'MP-RN19 (msj21): No se puede eliminar la categoria predeterminada - Sin Departamento -.';
    END IF;
END$$
DELIMITER ;

-- Semillas obligatorias del modulo producto
INSERT IGNORE INTO departamento (id_departamento, codigo, nombre, margen_utilidad_sugerido, es_predeterminado, activo)
VALUES (1, 'SIN-DEPTO', '- Sin Departamento -', 20.00, 1, 1);

INSERT IGNORE INTO unidad_medida (id_unidad, clave_sat, codigo, nombre, permite_decimales)
VALUES
  (1, 'H87', 'PZA', 'Pieza / Unidad', 0),
  (2, 'KGM', 'KG',  'Kilogramo (Granel)', 1),
  (3, 'LTR', 'L',   'Litro (Granel)', 1),
  (4, 'MTR', 'M',   'Metro (Granel)', 1),
  (5, 'E48', 'NO_APLICA', 'Servicio / No aplica', 0);

INSERT IGNORE INTO impuesto (id_impuesto, codigo, nombre, clave_sat, tipo, tasa_o_cuota, activo)
VALUES
  (1, 'IVA16',  'IVA 16%',  '002', 'TRASLADO', 0.160000, 1),
  (2, 'TASA0',  'IVA 0%',   '002', 'TRASLADO', 0.000000, 1),
  (3, 'EXENTO', 'Exento',   '002', 'EXENTO',   0.000000, 1),
  (4, 'IEPS8',  'IEPS 8%',  '003', 'TRASLADO', 0.080000, 1);
