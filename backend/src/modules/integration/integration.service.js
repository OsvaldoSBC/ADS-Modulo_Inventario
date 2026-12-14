import { pool } from '../../config/db.js';

/**
 * Capa de integración: único punto del backend que lee las tablas int_*.
 * Si los esquemas de otros equipos cambian, basta con ajustar la BD (vistas/sync)
 * o las consultas de este archivo.
 */
export async function listarSucursales() {
  const [rows] = await pool.query(
    'SELECT id_sucursal, codigo, nombre, es_matriz, activa FROM int_sucursal ORDER BY id_sucursal'
  );
  return rows;
}

export async function listarUsuarios() {
  const [rows] = await pool.query(
    'SELECT id_usuario, id_sucursal_principal, nombre, usuario, rol, activo FROM int_usuario ORDER BY id_usuario'
  );
  return rows;
}

export async function listarClientes() {
  const [rows] = await pool.query(
    'SELECT id_cliente, codigo, nombre_completo, rfc, telefono, email, direccion, activo FROM int_cliente ORDER BY id_cliente'
  );
  return rows;
}

export async function listarVentas() {
  const [rows] = await pool.query(
    `SELECT id_venta, id_sucursal, id_turno, id_cliente, id_usuario, folio,
            fecha_hora, tipo_venta, estado, total
     FROM int_venta
     ORDER BY fecha_hora DESC, id_venta DESC
     LIMIT 100`
  );
  return rows;
}

export async function listarOrdenesCompra() {
  const [rows] = await pool.query(
    `SELECT id_orden_compra, id_sucursal, numero, id_proveedor, id_usuario,
            estado, fecha_creacion, fecha_recepcion, total
     FROM int_orden_compra
     ORDER BY fecha_creacion DESC, id_orden_compra DESC
     LIMIT 100`
  );
  return rows;
}

export async function existeSucursal(idSucursal, conn = pool) {
  const [rows] = await conn.query('SELECT 1 FROM int_sucursal WHERE id_sucursal = ? LIMIT 1', [idSucursal]);
  return rows.length > 0;
}

export async function existeUsuario(idUsuario, conn = pool) {
  const [rows] = await conn.query('SELECT 1 FROM int_usuario WHERE id_usuario = ? LIMIT 1', [idUsuario]);
  return rows.length > 0;
}
