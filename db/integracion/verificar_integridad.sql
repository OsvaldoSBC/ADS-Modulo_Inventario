-- Verifica integridad referencial hacia int_* (sin FK, esquema v2.3).
-- Cada fila debe devolver huerfanos = 0.
SELECT 'almacen.id_sucursal' AS referencia, COUNT(*) AS huerfanos
  FROM almacen t LEFT JOIN int_sucursal x ON x.id_sucursal = t.id_sucursal WHERE x.id_sucursal IS NULL
UNION ALL SELECT 'promocion_producto.id_usuario_crea', COUNT(*)
  FROM promocion_producto t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_crea WHERE x.id_usuario IS NULL
UNION ALL SELECT 'historial_precio_costo.id_usuario', COUNT(*)
  FROM historial_precio_costo t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario WHERE x.id_usuario IS NULL
UNION ALL SELECT 'historial_precio_costo.id_usuario_autoriza', COUNT(*)
  FROM historial_precio_costo t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_autoriza WHERE t.id_usuario_autoriza IS NOT NULL AND x.id_usuario IS NULL
UNION ALL SELECT 'movimiento_inventario.id_usuario', COUNT(*)
  FROM movimiento_inventario t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario WHERE x.id_usuario IS NULL
UNION ALL SELECT 'ajuste_inventario.id_usuario_admin', COUNT(*)
  FROM ajuste_inventario t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_admin WHERE x.id_usuario IS NULL
UNION ALL SELECT 'traspaso_almacen.id_usuario_admin', COUNT(*)
  FROM traspaso_almacen t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_admin WHERE x.id_usuario IS NULL
UNION ALL SELECT 'cuenta_credito.id_cliente', COUNT(*)
  FROM cuenta_credito t LEFT JOIN int_cliente x ON x.id_cliente = t.id_cliente WHERE x.id_cliente IS NULL
UNION ALL SELECT 'cuenta_credito.id_usuario_aprueba', COUNT(*)
  FROM cuenta_credito t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_aprueba WHERE x.id_usuario IS NULL
UNION ALL SELECT 'cargo_credito.id_venta', COUNT(*)
  FROM cargo_credito t LEFT JOIN int_venta x ON x.id_venta = t.id_venta WHERE x.id_venta IS NULL
UNION ALL SELECT 'cargo_credito.id_usuario_empleado', COUNT(*)
  FROM cargo_credito t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_empleado WHERE x.id_usuario IS NULL
UNION ALL SELECT 'abono_credito.id_turno', COUNT(*)
  FROM abono_credito t LEFT JOIN int_caja_turno x ON x.id_turno = t.id_turno WHERE x.id_turno IS NULL
UNION ALL SELECT 'abono_credito.id_usuario', COUNT(*)
  FROM abono_credito t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario WHERE x.id_usuario IS NULL
UNION ALL SELECT 'abono_credito.id_forma_pago', COUNT(*)
  FROM abono_credito t LEFT JOIN int_forma_pago x ON x.id_forma_pago = t.id_forma_pago WHERE x.id_forma_pago IS NULL
UNION ALL SELECT 'historial_credito.id_usuario', COUNT(*)
  FROM historial_credito t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario WHERE x.id_usuario IS NULL
UNION ALL SELECT 'int_venta.id_almacen (almacen)', COUNT(*)
  FROM int_venta t LEFT JOIN almacen x ON x.id_almacen = t.id_almacen WHERE x.id_almacen IS NULL
UNION ALL SELECT 'int_detalle_venta.id_producto (producto)', COUNT(*)
  FROM int_detalle_venta t LEFT JOIN producto x ON x.id_producto = t.id_producto WHERE x.id_producto IS NULL
UNION ALL SELECT 'int_usuario_auth.id_usuario (int_usuario)', COUNT(*)
  FROM int_usuario_auth t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario WHERE x.id_usuario IS NULL;

