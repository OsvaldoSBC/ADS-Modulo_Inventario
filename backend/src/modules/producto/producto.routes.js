import { Router } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { existeUsuario } from '../integration/integration.service.js';

const router = Router();

router.get('/catalogos', async (_req, res) => {
  const [[departamentos], [unidades], [impuestos], [proveedores]] = await Promise.all([
    pool.query('SELECT id_departamento, codigo, nombre, margen_utilidad_sugerido, es_predeterminado, activo FROM departamento ORDER BY es_predeterminado DESC, nombre'),
    pool.query('SELECT id_unidad, clave_sat, codigo, nombre, permite_decimales FROM unidad_medida ORDER BY id_unidad'),
    pool.query('SELECT id_impuesto, codigo, nombre, tipo, tasa_o_cuota, activo FROM impuesto ORDER BY id_impuesto'),
    pool.query('SELECT id_proveedor, codigo, nombre_comercial, razon_social, dias_credito, activo FROM proveedor ORDER BY nombre_comercial'),
  ]);
  res.json({ departamentos, unidades, impuestos, proveedores });
});

router.get('/productos', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const params = [];
  let where = 'WHERE p.activo = 1';
  if (q) {
    where += ' AND (p.descripcion LIKE ? OR p.sku LIKE ? OR cb.codigo LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const [rows] = await pool.query(
    `SELECT p.id_producto, p.sku, p.descripcion, p.nombre_corto_ticket, p.modalidad_venta,
            p.precio_costo, p.porcentaje_ganancia, p.regla_redondeo, p.precio_venta, p.precio_mayoreo,
            p.usa_inventario, p.maneja_lotes_caducidad, p.dias_alerta_caducidad,
            p.disponible_venta, p.activo,
            p.id_departamento, d.nombre AS departamento,
            p.id_unidad_venta, uv.codigo AS unidad_venta, uv.permite_decimales,
            p.id_proveedor_principal, pr.nombre_comercial AS proveedor,
            p.id_impuesto, imp.codigo AS impuesto_codigo, imp.nombre AS impuesto_nombre,
            MAX(CASE WHEN cb.es_principal = 1 THEN cb.codigo END) AS codigo_barras_principal,
            COALESCE((SELECT SUM(s.stock_actual) FROM inventario_stock s WHERE s.id_producto = p.id_producto), 0) AS stock_total
     FROM producto p
     JOIN departamento d ON d.id_departamento = p.id_departamento
     JOIN unidad_medida uv ON uv.id_unidad = p.id_unidad_venta
     LEFT JOIN proveedor pr ON pr.id_proveedor = p.id_proveedor_principal
     JOIN impuesto imp ON imp.id_impuesto = p.id_impuesto
     LEFT JOIN codigo_barras_producto cb ON cb.id_producto = p.id_producto AND cb.activo = 1
     ${where}
     GROUP BY p.id_producto
     ORDER BY p.descripcion`,
    params
  );
  res.json(rows);
});

router.get('/productos/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError('ID de producto inválido.');
  const [rows] = await pool.query('SELECT * FROM producto WHERE id_producto = ?', [id]);
  if (!rows.length) throw new AppError('Producto no encontrado.', 404);
  const [codigos] = await pool.query(
    'SELECT id_codigo_barras, codigo, tipo, factor_conversion, es_principal, activo FROM codigo_barras_producto WHERE id_producto = ?',
    [id]
  );
  const [historial] = await pool.query(
    `SELECT h.id_historial_precio, h.origen_cambio, h.costo_anterior, h.costo_nuevo,
            h.precio_anterior, h.precio_nuevo, h.motivo, h.fecha_cambio, u.nombre_completo AS usuario
     FROM historial_precio_costo h
     LEFT JOIN int_usuario u ON u.id_usuario = h.id_usuario
     WHERE h.id_producto = ?
     ORDER BY h.fecha_cambio DESC
     LIMIT 20`,
    [id]
  );
  res.json({ ...rows[0], codigos_barras: codigos, historial_precios: historial });
});

router.post('/productos', async (req, res) => {
  const {
    id_departamento = 1,
    id_unidad_venta = 1,
    id_proveedor_principal = null,
    id_impuesto = 1,
    id_usuario = 1,
    sku,
    codigo_barras = null,
    descripcion,
    nombre_corto_ticket = null,
    modalidad_venta = 'UNIDAD',
    precio_costo = 0,
    precio_venta = 0,
    precio_mayoreo = 0,
    usa_inventario = 1,
    maneja_lotes_caducidad = 0,
  } = req.body || {};

  if (!sku || !descripcion) {
    throw new AppError('Campos obligatorios: sku y descripcion.');
  }
  const costo = Number(precio_costo);
  const venta = Number(precio_venta);
  if (costo < 0 || venta < 0) {
    throw new AppError('El costo y el precio de venta no pueden ser negativos.');
  }
  const ganancia = costo > 0 ? Number((((venta - costo) / costo) * 100).toFixed(2)) : 0;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    if (!(await existeUsuario(Number(id_usuario), conn))) {
      throw new AppError(`Usuario externo (int_usuario) no encontrado: ${id_usuario}`, 400);
    }

    const [result] = await conn.query(
      `INSERT INTO producto
        (id_departamento, id_unidad_venta, id_proveedor_principal, id_impuesto,
         sku, descripcion, nombre_corto_ticket, modalidad_venta,
         precio_costo, porcentaje_ganancia, precio_venta, precio_mayoreo,
         usa_inventario, maneja_lotes_caducidad)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        Number(id_departamento),
        Number(id_unidad_venta),
        id_proveedor_principal ? Number(id_proveedor_principal) : null,
        Number(id_impuesto),
        String(sku).trim(),
        String(descripcion).trim(),
        nombre_corto_ticket ? String(nombre_corto_ticket).trim().slice(0, 40) : null,
        modalidad_venta,
        costo,
        ganancia,
        venta,
        Number(precio_mayoreo || 0),
        usa_inventario ? 1 : 0,
        maneja_lotes_caducidad ? 1 : 0,
      ]
    );

    const idProducto = result.insertId;

    if (codigo_barras && String(codigo_barras).trim()) {
      const cb = String(codigo_barras).trim();
      await conn.query(
        `INSERT INTO codigo_barras_producto (id_producto, codigo, tipo, es_principal)
         VALUES (?, ?, ?, 1)`,
        [idProducto, cb, cb.startsWith('290') ? 'INTERNO_290' : 'EAN13']
      );
    }

    await conn.query(
      `INSERT INTO historial_precio_costo
        (id_producto, id_usuario, origen_cambio, costo_anterior, costo_nuevo, precio_anterior, precio_nuevo, motivo)
       VALUES (?, ?, 'ALTA', 0, ?, 0, ?, 'Alta inicial de producto')`,
      [idProducto, Number(id_usuario), costo, venta]
    );

    await conn.commit();
    res.status(201).json({ id_producto: idProducto });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

export default router;
