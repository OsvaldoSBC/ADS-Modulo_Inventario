-- Datos de prueba de producto e inventario (solo desarrollo, esquema v2.3).
-- Las semillas obligatorias (- Sin Departamento -, unidades, impuestos, almacenes) ya las insertan los 01_*.sql.
SET NAMES utf8mb4;

INSERT IGNORE INTO departamento (id_departamento, codigo, nombre, margen_utilidad_sugerido, es_predeterminado, activo) VALUES
  (2, 'ABR', 'Abarrotes', 25.00, 0, 1),
  (3, 'LAC', 'Lácteos y Refrigerados', 22.00, 0, 1),
  (4, 'BEB', 'Bebidas', 28.00, 0, 1);

INSERT IGNORE INTO proveedor (id_proveedor, codigo, nombre_comercial, razon_social, representante_preventa, telefono, dias_credito, acepta_cambios_danados) VALUES
  (1, 'PRV-001', 'Distribuidora Central', 'Distribuidora Central S.A. de C.V.', 'Luis Ramírez', '5559876543', 15, 1),
  (2, 'PRV-002', 'Lácteos del Valle', 'Lácteos del Valle S.A. de C.V.', 'Sofía Morales', '5554443322', 7, 1);

INSERT IGNORE INTO producto (
  id_producto, id_departamento, id_unidad_venta, id_proveedor_principal, id_impuesto,
  sku, descripcion, nombre_corto_ticket, modalidad_venta,
  precio_costo, porcentaje_ganancia, regla_redondeo, precio_venta, precio_mayoreo,
  usa_inventario, maneja_lotes_caducidad, dias_alerta_caducidad
) VALUES
  (1, 2, 1, 1, 2, 'ARR-001', 'Arroz Súper Extra 1 kg', 'ARROZ 1KG', 'UNIDAD', 10.50, 42.86, '00', 15.00, 13.50, 1, 0, 30),
  (2, 3, 1, 2, 2, 'LEC-001', 'Leche Entera Pasteurizada 1 L', 'LECHE 1L', 'UNIDAD', 13.80, 30.43, '00', 18.00, 16.50, 1, 1, 30),
  (3, 2, 2, 1, 2, 'FRJ-001', 'Frijol Negro a Granel (kg)', 'FRIJOL KG', 'GRANEL', 24.00, 25.00, '00', 30.00, 27.50, 1, 0, 30),
  (4, 4, 1, 1, 1, 'REF-001', 'Refresco Cola 600 ml', 'REFRESCO 600ML', 'UNIDAD', 11.00, 36.36, '00', 15.00, 13.00, 1, 1, 30);

INSERT IGNORE INTO codigo_barras_producto (id_producto, codigo, tipo, factor_conversion, es_principal) VALUES
  (1, '7501000000011', 'EAN13', 1.000, 1),
  (2, '7501000000028', 'EAN13', 1.000, 1),
  (3, '2900000000031', 'INTERNO_290', 1.000, 1),
  (4, '7501000000042', 'EAN13', 1.000, 1);

INSERT IGNORE INTO inventario_stock (id_inventario, id_producto, id_almacen, stock_actual, stock_minimo, stock_maximo, costo_promedio) VALUES
  (1, 1, 1, 47.000, 15.000, 100.000, 10.5000),
  (2, 1, 2, 80.000, 30.000, 200.000, 10.5000),
  (3, 2, 1,  8.000, 12.000,  60.000, 13.8000),
  (4, 3, 1, 22.500, 10.000,  50.000, 24.0000),
  (5, 4, 1, 36.000, 24.000, 120.000, 11.0000);

INSERT IGNORE INTO lote_inventario (id_lote, id_inventario, id_producto, id_almacen, id_proveedor, numero_lote, fecha_ingreso, fecha_caducidad, cantidad_inicial, cantidad_restante, costo_unitario, estatus) VALUES
  (1, 3, 2, 1, 2, 'LOT-LEC-2026A', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 18 DAY), 20.000, 8.000, 13.8000, 'POR_VENCER'),
  (2, 5, 4, 1, 1, 'LOT-REF-2026B', CURDATE(), DATE_ADD(CURDATE(), INTERVAL 120 DAY), 36.000, 36.000, 11.0000, 'VIGENTE');

INSERT IGNORE INTO movimiento_inventario (
  id_inventario, id_producto, id_almacen, id_lote, id_usuario,
  tipo_movimiento, naturaleza, cantidad, stock_anterior, stock_nuevo,
  costo_unitario, importe_total, motivo, referencia_tipo, referencia_id
) VALUES
  (1, 1, 1, NULL, 2, 'ENTRADA_STOCK', 'ENTRADA', 50.000,  0.000, 50.000, 10.5000, 525.00, 'Carga inicial de arroz', 'INICIAL', 1),
  (1, 1, 1, NULL, 3, 'SALIDA_VENTA',  'SALIDA',   3.000, 50.000, 47.000, 10.5000,  31.50, 'Venta mostrador V-000001', 'VENTA', 1),
  (3, 2, 1, 1,    2, 'ENTRADA_STOCK', 'ENTRADA', 13.000,  0.000, 13.000, 13.8000, 179.40, 'Recepción lote LOT-LEC-2026A', 'LOTE', 1),
  (3, 2, 1, 1,    3, 'SALIDA_VENTA',  'SALIDA',   5.000, 13.000,  8.000, 13.8000,  69.00, 'Venta crédito V-000002', 'VENTA', 2);

INSERT IGNORE INTO alerta_inventario (id_inventario, id_lote, tipo_alerta, mensaje, atendida) VALUES
  (3, NULL, 'STOCK_MINIMO', 'Leche Entera 1 L por debajo del mínimo en Mostrador (8 / 12).', 0),
  (3, 1, 'PROXIMO_CADUCAR', 'Lote LOT-LEC-2026A próximo a caducar en menos de 30 días.', 0);
