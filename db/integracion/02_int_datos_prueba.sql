-- Datos de prueba de las tablas int_* (solo desarrollo, esquema v2.3).
SET NAMES utf8mb4;

INSERT IGNORE INTO int_sucursal (id_sucursal, codigo, nombre, es_matriz, activa) VALUES
  (1, 'SUC-01', 'Abarrotec Matriz', 1, 1),
  (2, 'SUC-02', 'Sucursal Norte', 0, 1);

INSERT IGNORE INTO int_usuario (id_usuario, id_sucursal_principal, nombre_completo, username, rol, activo) VALUES
  (1, 1, 'Administrador', 'admin', 'ADMINISTRADOR', 1),
  (2, 1, 'Empleado de confianza', 'confianza', 'EMPLEADO_CONFIANZA', 1),
  (3, 1, 'Empleado', 'empleado', 'EMPLEADO', 1);

-- Credenciales iniciales:
--   admin     / admin123     (PIN autorizacion: 1234)
--   confianza / confianza123
--   empleado  / empleado123
INSERT IGNORE INTO int_usuario_auth (id_usuario, contrasena_hash, pin_autorizacion_hash) VALUES
  (1, '$2b$10$psDufvaIqe1Yj4G2SEu/nute3tyaQHI5TfzqZt184ANHkICDo/dkG', '$2b$10$DF.tJntDSfCrIvwjUj5kN.7olh.qPF7JYs/6N802Ofaia/ADGULp.'),
  (2, '$2b$10$tCorTjk8Mw9s.IZ4Uc3f/eloJQFo4tCc1hajzPuZ47eHdAVO4UVHu', NULL),
  (3, '$2b$10$sAquV7yN0lBzmSSziJY2EuBxkqNj1Ip8dNNvQ6g.EN0UNvblL5DBK', NULL);

INSERT IGNORE INTO int_forma_pago (id_forma_pago, codigo, nombre, afecta_efectivo_caja, requiere_referencia, comision_porcentaje, habilitada) VALUES
  (1, 'EFECTIVO',      'Efectivo',      1, 0, 0.00, 1),
  (2, 'TARJETA',       'Tarjeta',       0, 1, 0.00, 1),
  (3, 'TRANSFERENCIA', 'Transferencia', 0, 1, 0.00, 1);

INSERT IGNORE INTO int_cliente (id_cliente, codigo, tipo, nombre_completo, rfc, telefono_principal, email, direccion_completa, activo) VALUES
  (1, 'CLI-0001', 'PUBLICO_GENERAL', 'Público en General', NULL, NULL, NULL, NULL, 1),
  (2, 'CLI-0002', 'FISICA', 'María López Hernández', 'LOHM850412ABC', '5551234567', 'maria@example.com', 'Av. Juárez #120, Col. Centro', 1);

INSERT IGNORE INTO int_caja_turno (id_turno, id_sucursal, id_usuario_empleado, caja_numero, fondo_inicial, efectivo_esperado, total_ventas_credito, fecha_apertura, estado) VALUES
  (1, 1, 3, 'CAJA-01', 1500.00, 1695.00, 90.00, DATE_SUB(NOW(), INTERVAL 6 HOUR), 'ABIERTA'),
  (2, 1, 2, 'CAJA-02', 1000.00, 1180.00,  0.00, DATE_SUB(NOW(), INTERVAL 1 DAY), 'CERRADA');

INSERT IGNORE INTO int_venta (id_venta, id_sucursal, id_almacen, id_turno, id_cliente, id_usuario_empleado, folio, fecha_hora, tipo_venta, estado, estado_entrega, subtotal, impuestos, total, es_credito) VALUES
  (1, 1, 1, 1, 1, 3, 'V-000001', DATE_SUB(NOW(), INTERVAL 3 HOUR), 'CONTADO', 'COMPLETADA', 'SURTIDA',  45.00,  0.00,  45.00, 0),
  (2, 1, 1, 1, 2, 3, 'V-000002', DATE_SUB(NOW(), INTERVAL 2 HOUR), 'CREDITO', 'COMPLETADA', 'SURTIDA',  77.59, 12.41,  90.00, 1),
  (3, 1, 1, 1, 1, 3, 'V-000003', DATE_SUB(NOW(), INTERVAL 1 HOUR), 'CONTADO', 'COMPLETADA', 'SURTIDA', 150.00,  0.00, 150.00, 0),
  (4, 1, 1, 2, 1, 2, 'V-000004', DATE_SUB(NOW(), INTERVAL 1 DAY),  'CONTADO', 'COMPLETADA', 'SURTIDA', 155.17, 24.83, 180.00, 0),
  (5, 1, 1, 1, 1, 3, 'V-000005', DATE_SUB(NOW(), INTERVAL 30 MINUTE), 'CONTADO', 'CANCELADA', 'CANCELADA', 300.00, 0.00, 300.00, 0);

INSERT IGNORE INTO int_detalle_venta (id_detalle_venta, id_venta, id_producto, cantidad, precio_unitario, costo_unitario, impuesto_importe, importe, es_promocion) VALUES
  (1, 1, 1,  3.000, 15.00, 10.50,  0.00,  45.00, 0),
  (2, 2, 2,  5.000, 18.00, 13.80, 12.41,  90.00, 0),
  (3, 3, 3,  5.000, 30.00, 24.00,  0.00, 150.00, 0),
  (4, 4, 4, 12.000, 15.00, 11.00, 24.83, 180.00, 0),
  (5, 5, 1, 20.000, 15.00, 10.50,  0.00, 300.00, 0);
