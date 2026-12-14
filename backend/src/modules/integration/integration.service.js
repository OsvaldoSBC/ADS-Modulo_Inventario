import { pool } from '../../config/db.js';

/**
 * Capa de integración (v2.3): único punto del backend que lee las tablas int_*.
 */
export async function listarSucursales() {
  const [rows] = await pool.query(
    'SELECT id_sucursal, codigo, nombre, es_matriz, activa FROM int_sucursal ORDER BY id_sucursal'
  );
  return rows;
}

export async function listarUsuarios() {
  const [rows] = await pool.query(
    'SELECT id_usuario, id_sucursal_principal, nombre_completo, username, rol, activo FROM int_usuario ORDER BY id_usuario'
  );
  return rows;
}

export async function obtenerUsuarioConAuth(username) {
  const [rows] = await pool.query(
    `SELECT u.id_usuario, u.id_sucursal_principal, u.nombre_completo, u.username, u.rol, u.activo,
            a.contrasena_hash, a.pin_autorizacion_hash
     FROM int_usuario u
     JOIN int_usuario_auth a ON a.id_usuario = u.id_usuario
     WHERE u.username = ?
     LIMIT 1`,
    [username]
  );
  return rows[0] || null;
}

export async function listarClientes() {
  const [rows] = await pool.query(
    'SELECT id_cliente, codigo, tipo, nombre_completo, rfc, telefono_principal, email, activo FROM int_cliente ORDER BY id_cliente'
  );
  return rows;
}

export async function listarVentas() {
  const [rows] = await pool.query(
    `SELECT id_venta, id_sucursal, id_almacen, id_turno, id_cliente, id_usuario_empleado,
            folio, fecha_hora, tipo_venta, estado, estado_entrega, subtotal, impuestos, total, es_credito
     FROM int_venta
     ORDER BY fecha_hora DESC, id_venta DESC
     LIMIT 100`
  );
  return rows;
}

export async function listarFormasPago() {
  const [rows] = await pool.query(
    'SELECT id_forma_pago, codigo, nombre, afecta_efectivo_caja, requiere_referencia, comision_porcentaje, habilitada FROM int_forma_pago ORDER BY id_forma_pago'
  );
  return rows;
}

export async function listarTurnos() {
  const [rows] = await pool.query(
    `SELECT id_turno, id_sucursal, id_usuario_empleado, caja_numero, fondo_inicial,
            efectivo_esperado, total_ventas_credito, fecha_apertura, fecha_cierre, estado
     FROM int_caja_turno
     ORDER BY fecha_apertura DESC, id_turno DESC
     LIMIT 50`
  );
  return rows;
}

export async function verificarIntegridad() {
  const [rows] = await pool.query(`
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
      FROM int_usuario_auth t LEFT JOIN int_usuario x ON x.id_usuario = t.id_usuario WHERE x.id_usuario IS NULL
  `);
  return rows.map((r) => ({ referencia: r.referencia, huerfanos: Number(r.huerfanos) }));
}

export async function existeUsuario(idUsuario, conn = pool) {
  const [rows] = await conn.query('SELECT 1 FROM int_usuario WHERE id_usuario = ? AND activo = 1 LIMIT 1', [idUsuario]);
  return rows.length > 0;
}

export async function existeSucursal(idSucursal, conn = pool) {
  const [rows] = await conn.query('SELECT 1 FROM int_sucursal WHERE id_sucursal = ? AND activa = 1 LIMIT 1', [idSucursal]);
  return rows.length > 0;
}
