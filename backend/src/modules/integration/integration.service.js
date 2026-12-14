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

export async function existeUsuario(idUsuario, conn = pool) {
  const [rows] = await conn.query('SELECT 1 FROM int_usuario WHERE id_usuario = ? AND activo = 1 LIMIT 1', [idUsuario]);
  return rows.length > 0;
}

export async function existeSucursal(idSucursal, conn = pool) {
  const [rows] = await conn.query('SELECT 1 FROM int_sucursal WHERE id_sucursal = ? AND activa = 1 LIMIT 1', [idSucursal]);
  return rows.length > 0;
}
