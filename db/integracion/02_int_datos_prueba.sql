-- Datos de prueba de las tablas int_* (solo desarrollo, esquema v2.3).
SET NAMES utf8mb4;

INSERT IGNORE INTO int_sucursal (id_sucursal, codigo, nombre, es_matriz, activa) VALUES
  (1, 'SUC-01', 'Abarrotec Matriz', 1, 1),
  (2, 'SUC-02', 'Sucursal Norte', 0, 1);

INSERT IGNORE INTO int_usuario (id_usuario, id_sucursal_principal, nombre_completo, username, rol, activo) VALUES
  (1, 1, 'Osvaldo Administrador', 'admin', 'ADMINISTRADOR', 1),
  (2, 1, 'Ana Encargada', 'ana', 'EMPLEADO_CONFIANZA', 1),
  (3, 1, 'Carlos Cajero', 'carlos', 'EMPLEADO', 1);

INSERT IGNORE INTO int_forma_pago (id_forma_pago, codigo, nombre, afecta_efectivo_caja, requiere_referencia, comision_porcentaje, habilitada) VALUES
  (1, 'EFECTIVO',      'Efectivo',      1, 0, 0.00, 1),
  (2, 'TARJETA',       'Tarjeta',       0, 1, 0.00, 1),
  (3, 'TRANSFERENCIA', 'Transferencia', 0, 1, 0.00, 1);

INSERT IGNORE INTO int_cliente (id_cliente, codigo, tipo, nombre_completo, rfc, telefono_principal, email, direccion_completa, activo) VALUES
  (1, 'CLI-0001', 'PUBLICO_GENERAL', 'Público en General', NULL, NULL, NULL, NULL, 1),
  (2, 'CLI-0002', 'FISICA', 'María López Hernández', 'LOHM850412ABC', '5551234567', 'maria@example.com', 'Av. Juárez #120, Col. Centro', 1);

INSERT IGNORE INTO int_caja_turno (id_turno, id_sucursal, id_usuario_empleado, caja_numero, fondo_inicial, efectivo_esperado, total_ventas_credito, fecha_apertura, estado) VALUES
  (1, 1, 3, 'CAJA-01', 1500.00, 1545.00, 90.00, '2026-12-14 08:00:00', 'ABIERTA');

INSERT IGNORE INTO int_venta (id_venta, id_sucursal, id_almacen, id_turno, id_cliente, id_usuario_empleado, folio, fecha_hora, tipo_venta, estado, estado_entrega, subtotal, impuestos, total, es_credito) VALUES
  (1, 1, 1, 1, 1, 3, 'V-000001', '2026-12-14 09:15:00', 'CONTADO', 'COMPLETADA', 'SURTIDA', 45.00, 0.00, 45.00, 0),
  (2, 1, 1, 1, 2, 3, 'V-000002', '2026-12-14 10:30:00', 'CREDITO', 'COMPLETADA', 'SURTIDA', 77.59, 12.41, 90.00, 1);

INSERT IGNORE INTO int_detalle_venta (id_detalle_venta, id_venta, id_producto, cantidad, precio_unitario, costo_unitario, impuesto_importe, importe, es_promocion) VALUES
  (1, 1, 1, 3.000, 15.00, 10.50, 0.00, 45.00, 0),
  (2, 2, 2, 5.000, 18.00, 13.80, 12.41, 90.00, 0);
