-- ============================================================================
-- MODULO DE CREDITO (fuente: 00_ABARROTEC_UNIFICADO_v2.3.sql, 6 tablas)
-- No se programa; se conserva el esquema integro con triggers de inmutabilidad.
-- Cliente, venta, caja_turno, forma_pago y usuario son externos (int_*).
-- ============================================================================
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS politica_credito (
    id_politica INT NOT NULL AUTO_INCREMENT,
    nombre VARCHAR(80) NOT NULL,
    dias_plazo_defecto SMALLINT NOT NULL DEFAULT 30,
    dias_gracia_mora SMALLINT NOT NULL DEFAULT 0,
    bloquear_si_tiene_vencidos TINYINT(1) NOT NULL DEFAULT 1,
    activa TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id_politica),
    UNIQUE KEY uq_politica_credito_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cuenta_credito (
    id_cuenta_credito BIGINT NOT NULL AUTO_INCREMENT,
    id_cliente BIGINT NOT NULL COMMENT 'Ref. int_cliente',
    id_politica INT NOT NULL,
    id_usuario_aprueba INT NOT NULL COMMENT 'Ref. int_usuario',
    numero_cuenta VARCHAR(30) NOT NULL,
    limite_credito DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    saldo_deudor DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    credito_disponible DECIMAL(12,2) GENERATED ALWAYS AS (GREATEST(limite_credito - saldo_deudor, 0.00)) STORED,
    dias_plazo SMALLINT NOT NULL DEFAULT 30,
    estado_cuenta ENUM('ACTIVA','BLOQUEADA','CANCELADA') NOT NULL DEFAULT 'ACTIVA',
    estatus_mora ENUM('AL_CORRIENTE','EN_MORA') NOT NULL DEFAULT 'AL_CORRIENTE',
    total_movimientos INT NOT NULL DEFAULT 0,
    fecha_apertura DATE NOT NULL,
    fecha_ultimo_pago DATE NULL DEFAULT NULL,
    PRIMARY KEY (id_cuenta_credito),
    UNIQUE KEY uq_cuenta_credito_id_cliente (id_cliente),
    UNIQUE KEY uq_cuenta_credito_numero_cuenta (numero_cuenta),
    KEY idx_cred_top_recurrentes (estado_cuenta, total_movimientos),
    KEY idx_cred_mora (estatus_mora, saldo_deudor),
    CONSTRAINT chk_cred_limite_no_neg CHECK (limite_credito >= 0),
    CONSTRAINT chk_cred_saldo_no_neg CHECK (saldo_deudor >= 0),
    CONSTRAINT chk_cred_plazo_pos CHECK (dias_plazo > 0),
    CONSTRAINT fk_cuenta_credito_id_politica FOREIGN KEY (id_politica) REFERENCES politica_credito (id_politica) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cargo_credito (
    id_cargo BIGINT NOT NULL AUTO_INCREMENT,
    id_cuenta_credito BIGINT NOT NULL,
    id_venta BIGINT NOT NULL COMMENT 'Ref. int_venta',
    id_usuario_empleado INT NOT NULL COMMENT 'Ref. int_usuario',
    folio_nota VARCHAR(30) NOT NULL,
    monto_original DECIMAL(12,2) NOT NULL,
    enganche_pagado DECIMAL(12,2) NOT NULL DEFAULT 0.00,
    monto_financiado DECIMAL(12,2) NOT NULL,
    saldo_pendiente DECIMAL(12,2) NOT NULL,
    fecha_emision TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_vencimiento DATE NOT NULL,
    estado ENUM('PENDIENTE','PARCIAL','SALDADA','VENCIDO') NOT NULL DEFAULT 'PENDIENTE',
    PRIMARY KEY (id_cargo),
    UNIQUE KEY uq_cargo_credito_id_venta (id_venta),
    UNIQUE KEY uq_cargo_credito_folio_nota (folio_nota),
    KEY idx_cargo_cuenta_estado (id_cuenta_credito, estado, fecha_emision),
    KEY idx_cargo_venc (fecha_vencimiento, estado),
    CONSTRAINT chk_cargo_montos CHECK (monto_financiado > 0 AND saldo_pendiente >= 0 AND saldo_pendiente <= monto_financiado),
    CONSTRAINT fk_cargo_credito_id_cuenta_credito FOREIGN KEY (id_cuenta_credito) REFERENCES cuenta_credito (id_cuenta_credito) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS abono_credito (
    id_abono BIGINT NOT NULL AUTO_INCREMENT,
    id_cuenta_credito BIGINT NOT NULL,
    id_turno BIGINT NOT NULL COMMENT 'Ref. int_caja_turno',
    id_usuario INT NOT NULL COMMENT 'Ref. int_usuario',
    id_forma_pago INT NOT NULL COMMENT 'Ref. int_forma_pago',
    id_abono_origen BIGINT NULL DEFAULT NULL,
    folio_recibo VARCHAR(30) NOT NULL,
    tipo_operacion ENUM('ABONO_PARCIAL','LIQUIDACION_TOTAL','DEVOLUCION_ABONO','DEVOLUCION_LIQUIDACION') NOT NULL DEFAULT 'ABONO_PARCIAL',
    monto_total DECIMAL(12,2) NOT NULL,
    saldo_anterior DECIMAL(12,2) NOT NULL,
    saldo_nuevo DECIMAL(12,2) NOT NULL,
    referencia_pago VARCHAR(80) NULL DEFAULT NULL,
    motivo VARCHAR(255) NULL DEFAULT NULL,
    anulado TINYINT(1) NOT NULL DEFAULT 0,
    fecha_hora TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_abono),
    UNIQUE KEY uq_abono_credito_folio_recibo (folio_recibo),
    KEY idx_abono_cuenta_fecha (id_cuenta_credito, fecha_hora),
    KEY idx_abono_turno (id_turno),
    CONSTRAINT chk_abono_monto_pos CHECK (monto_total > 0),
    CONSTRAINT fk_abono_credito_id_cuenta_credito FOREIGN KEY (id_cuenta_credito) REFERENCES cuenta_credito (id_cuenta_credito) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_abono_credito_id_abono_origen FOREIGN KEY (id_abono_origen) REFERENCES abono_credito (id_abono) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS aplicacion_abono (
    id_aplicacion BIGINT NOT NULL AUTO_INCREMENT,
    id_abono BIGINT NOT NULL,
    id_cargo BIGINT NOT NULL,
    modo_aplicacion ENUM('NOTA_ESPECIFICA','DISTRIBUCION_FIFO','LIQUIDACION_TOTAL','REVERSION') NOT NULL DEFAULT 'DISTRIBUCION_FIFO',
    monto_aplicado DECIMAL(12,2) NOT NULL,
    saldo_nota_anterior DECIMAL(12,2) NOT NULL,
    saldo_nota_nuevo DECIMAL(12,2) NOT NULL,
    fecha_aplicacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_aplicacion),
    KEY idx_apl_abono (id_abono),
    KEY idx_apl_cargo (id_cargo),
    CONSTRAINT chk_apl_monto_pos CHECK (monto_aplicado > 0),
    CONSTRAINT fk_aplicacion_abono_id_abono FOREIGN KEY (id_abono) REFERENCES abono_credito (id_abono) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_aplicacion_abono_id_cargo FOREIGN KEY (id_cargo) REFERENCES cargo_credito (id_cargo) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS historial_credito (
    id_historial_credito BIGINT NOT NULL AUTO_INCREMENT,
    id_cuenta_credito BIGINT NOT NULL,
    id_usuario INT NOT NULL COMMENT 'Ref. int_usuario',
    tipo_evento ENUM('APERTURA','MODIFICACION_LIMITE','CAMBIO_ESTADO','CARGO','ABONO','LIQUIDACION','CANCELACION_ABONO','CANCELACION_LIQUIDACION') NOT NULL,
    limite_anterior DECIMAL(12,2) NULL DEFAULT NULL,
    limite_nuevo DECIMAL(12,2) NULL DEFAULT NULL,
    saldo_anterior DECIMAL(12,2) NULL DEFAULT NULL,
    saldo_nuevo DECIMAL(12,2) NULL DEFAULT NULL,
    estado_anterior VARCHAR(30) NULL DEFAULT NULL,
    estado_nuevo VARCHAR(30) NULL DEFAULT NULL,
    motivo VARCHAR(255) NOT NULL,
    fecha_evento TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_historial_credito),
    KEY idx_hc_cuenta_fecha (id_cuenta_credito, fecha_evento),
    CONSTRAINT fk_historial_credito_id_cuenta_credito FOREIGN KEY (id_cuenta_credito) REFERENCES cuenta_credito (id_cuenta_credito) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$
DROP TRIGGER IF EXISTS trg_hc_no_update$$
CREATE TRIGGER trg_hc_no_update BEFORE UPDATE ON historial_credito FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'MC-RN12: Prohibido modificar registros historicos de credito.';
END$$

DROP TRIGGER IF EXISTS trg_hc_no_delete$$
CREATE TRIGGER trg_hc_no_delete BEFORE DELETE ON historial_credito FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'MC-RN12: Prohibido eliminar registros historicos de credito.';
END$$

DROP TRIGGER IF EXISTS trg_abono_no_alter_montos$$
CREATE TRIGGER trg_abono_no_alter_montos BEFORE UPDATE ON abono_credito FOR EACH ROW
BEGIN
    IF OLD.monto_total <> NEW.monto_total OR OLD.saldo_anterior <> NEW.saldo_anterior
       OR OLD.saldo_nuevo <> NEW.saldo_nuevo OR OLD.folio_recibo <> NEW.folio_recibo
       OR OLD.tipo_operacion <> NEW.tipo_operacion OR (OLD.anulado = 1 AND NEW.anulado = 0) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'MC-RN12: Prohibido alterar montos de abonos; solo marcar anulado=1 con movimiento inverso.';
    END IF;
END$$

DROP TRIGGER IF EXISTS trg_abono_no_delete$$
CREATE TRIGGER trg_abono_no_delete BEFORE DELETE ON abono_credito FOR EACH ROW
BEGIN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'MC-RN12: Prohibido eliminar abonos; toda cancelacion debe generar movimiento inverso.';
END$$
DELIMITER ;

INSERT IGNORE INTO politica_credito (id_politica, nombre, dias_plazo_defecto, dias_gracia_mora, bloquear_si_tiene_vencidos, activa)
VALUES (1, 'Politica Estandar Abarrotec', 30, 0, 1, 1);
