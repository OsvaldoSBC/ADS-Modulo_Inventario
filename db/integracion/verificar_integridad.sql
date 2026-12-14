-- Verifica integridad referencial hacia int_* (no hay FK, se revisa aqui).
-- Cada fila devuelta es un problema: columna con valores que no existen en int_*.
SELECT 'almacen.id_sucursal' AS referencia, COUNT(*) AS huerfanos
  FROM almacen t LEFT JOIN int_sucursal x ON x.id_sucursal = t.id_sucursal WHERE x.id_sucursal IS NULL
UNION ALL SELECT 'lista_precio.id_sucursal', COUNT(*)
  FROM lista_precio t LEFT JOIN int_sucursal x ON x.id_sucursal = t.id_sucursal WHERE t.id_sucursal IS NOT NULL AND x.id_sucursal IS NULL
UNION ALL SELECT 'historial_precio_costo.id_usuario', COUNT(*)
  FROM historial_precio_costo t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario WHERE x.id_usuario IS NULL
UNION ALL SELECT 'movimiento_inventario.id_usuario', COUNT(*)
  FROM movimiento_inventario t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario WHERE x.id_usuario IS NULL
UNION ALL SELECT 'ajuste_merma_inventario.id_usuario_solicita', COUNT(*)
  FROM ajuste_merma_inventario t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_solicita WHERE x.id_usuario IS NULL
UNION ALL SELECT 'ajuste_merma_inventario.id_usuario_autoriza', COUNT(*)
  FROM ajuste_merma_inventario t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_autoriza WHERE t.id_usuario_autoriza IS NOT NULL AND x.id_usuario IS NULL
UNION ALL SELECT 'traspaso_almacen.id_usuario_envia', COUNT(*)
  FROM traspaso_almacen t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_envia WHERE x.id_usuario IS NULL
UNION ALL SELECT 'traspaso_almacen.id_usuario_recibe', COUNT(*)
  FROM traspaso_almacen t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_recibe WHERE t.id_usuario_recibe IS NOT NULL AND x.id_usuario IS NULL
UNION ALL SELECT 'conteo_fisico.id_usuario_responsable', COUNT(*)
  FROM conteo_fisico t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_responsable WHERE x.id_usuario IS NULL
UNION ALL SELECT 'cliente_lista_precio.id_cliente', COUNT(*)
  FROM cliente_lista_precio t LEFT JOIN int_cliente x ON x.id_cliente = t.id_cliente WHERE x.id_cliente IS NULL
UNION ALL SELECT 'perfil_credito_cliente.id_cliente', COUNT(*)
  FROM perfil_credito_cliente t LEFT JOIN int_cliente x ON x.id_cliente = t.id_cliente WHERE x.id_cliente IS NULL
UNION ALL SELECT 'cuenta_credito.id_cliente', COUNT(*)
  FROM cuenta_credito t LEFT JOIN int_cliente x ON x.id_cliente = t.id_cliente WHERE x.id_cliente IS NULL
UNION ALL SELECT 'cuenta_credito.id_usuario_aprueba', COUNT(*)
  FROM cuenta_credito t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_aprueba WHERE x.id_usuario IS NULL
UNION ALL SELECT 'cargo_credito.id_venta', COUNT(*)
  FROM cargo_credito t LEFT JOIN int_venta x ON x.id_venta = t.id_venta WHERE x.id_venta IS NULL
UNION ALL SELECT 'cargo_credito.id_sucursal', COUNT(*)
  FROM cargo_credito t LEFT JOIN int_sucursal x ON x.id_sucursal = t.id_sucursal WHERE x.id_sucursal IS NULL
UNION ALL SELECT 'cargo_credito.id_usuario_cajero', COUNT(*)
  FROM cargo_credito t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_cajero WHERE x.id_usuario IS NULL
UNION ALL SELECT 'abono_credito.id_turno', COUNT(*)
  FROM abono_credito t LEFT JOIN int_caja_turno x ON x.id_turno = t.id_turno WHERE x.id_turno IS NULL
UNION ALL SELECT 'abono_credito.id_usuario_cajero', COUNT(*)
  FROM abono_credito t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_cajero WHERE x.id_usuario IS NULL
UNION ALL SELECT 'abono_credito.id_forma_pago', COUNT(*)
  FROM abono_credito t LEFT JOIN int_forma_pago x ON x.id_forma_pago = t.id_forma_pago WHERE x.id_forma_pago IS NULL
UNION ALL SELECT 'interes_moratorio.id_usuario_condona', COUNT(*)
  FROM interes_moratorio t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_condona WHERE t.id_usuario_condona IS NOT NULL AND x.id_usuario IS NULL
UNION ALL SELECT 'historial_credito.id_usuario_autoriza', COUNT(*)
  FROM historial_credito t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_autoriza WHERE x.id_usuario IS NULL
UNION ALL SELECT 'gestion_cobranza.id_usuario_gestor', COUNT(*)
  FROM gestion_cobranza t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario_gestor WHERE x.id_usuario IS NULL
UNION ALL SELECT 'int_detalle_venta.id_producto (producto)', COUNT(*)
  FROM int_detalle_venta t LEFT JOIN producto x ON x.id_producto = t.id_producto WHERE x.id_producto IS NULL
UNION ALL SELECT 'int_detalle_orden_compra.id_producto (producto)', COUNT(*)
  FROM int_detalle_orden_compra t LEFT JOIN producto x ON x.id_producto = t.id_producto WHERE x.id_producto IS NULL
UNION ALL SELECT 'int_orden_compra.id_proveedor (proveedor)', COUNT(*)
  FROM int_orden_compra t LEFT JOIN proveedor x ON x.id_proveedor = t.id_proveedor WHERE x.id_proveedor IS NULL;
