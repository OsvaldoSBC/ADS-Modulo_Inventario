import { Router } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';

const router = Router();

router.get('/catalogos', async (_req, res) => {
  const [[departamentos], [marcas], [unidades], [proveedores], [listasPrecio]] = await Promise.all([
    pool.query('SELECT id_departamento, codigo, nombre, activo FROM departamento ORDER BY nombre'),
    pool.query('SELECT id_marca, nombre, activo FROM marca ORDER BY nombre'),
    pool.query('SELECT id_unidad, codigo, nombre, permite_decimales FROM unidad_medida ORDER BY nombre'),
    pool.query('SELECT id_proveedor, codigo, nombre, activo FROM proveedor ORDER BY nombre'),
    pool.query('SELECT id_lista_precio, nombre, tipo, activa FROM lista_precio ORDER BY prioridad, nombre'),
  ]);
  res.json({ departamentos, marcas, unidades, proveedores, listasPrecio });
});

router.get('/productos', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const params = [];
  let where = 'WHERE p.deleted_at IS NULL';
  if (q) {
    where += ' AND (p.nombre LIKE ? OR p.sku LIKE ? OR p.codigo_barras LIKE ?)';
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const [rows] = await pool.query(
    `SELECT p.id_producto, p.sku, p.codigo_barras, p.nombre, p.descripcion,
            p.tipo_venta, p.precio_costo, p.costo_promedio, p.precio_venta, p.precio_mayoreo,
            p.usa_inventario, p.maneja_lotes, p.maneja_caducidad, p.activo,
            p.id_departamento, d.nombre AS departamento,
            p.id_marca, m.nombre AS marca,
            p.id_unidad_venta, uv.codigo AS unidad_venta,
            p.id_unidad_compra, uc.codigo AS unidad_compra,
            COALESCE(SUM(s.cantidad_existencia), 0) AS existencia_total
     FROM producto p
     JOIN departamento d ON d.id_departamento = p.id_departamento
     LEFT JOIN marca m ON m.id_marca = p.id_marca
     JOIN unidad_medida uv ON uv.id_unidad = p.id_unidad_venta
     JOIN unidad_medida uc ON uc.id_unidad = p.id_unidad_compra
     LEFT JOIN inventario_stock s ON s.id_producto = p.id_producto
     ${where}
     GROUP BY p.id_producto
     ORDER BY p.nombre`,
    params
  );
  res.json(rows);
});

router.get('/productos/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError('ID de producto inválido.');
  const [rows] = await pool.query('SELECT * FROM producto WHERE id_producto = ? AND deleted_at IS NULL', [id]);
  if (!rows.length) throw new AppError('Producto no encontrado.', 404);
  res.json(rows[0]);
});

router.post('/productos', async (req, res) => {
  const {
    id_departamento,
    id_marca = null,
    id_unidad_venta,
    id_unidad_compra,
    sku,
    codigo_barras = null,
    nombre,
    descripcion = null,
    tipo_venta = 'UNIDAD',
    precio_costo = 0,
    precio_venta = 0,
    precio_mayoreo = 0,
    usa_inventario = 1,
    maneja_lotes = 0,
    maneja_caducidad = 0,
  } = req.body || {};

  if (!id_departamento || !id_unidad_venta || !id_unidad_compra || !sku || !nombre) {
    throw new AppError('Faltan campos obligatorios: id_departamento, id_unidad_venta, id_unidad_compra, sku, nombre.');
  }

  const [result] = await pool.query(
    `INSERT INTO producto
      (id_departamento, id_marca, id_unidad_venta, id_unidad_compra, sku, codigo_barras, nombre,
       descripcion, tipo_venta, precio_costo, costo_promedio, precio_venta, precio_mayoreo,
       usa_inventario, maneja_lotes, maneja_caducidad)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id_departamento,
      id_marca || null,
      id_unidad_venta,
      id_unidad_compra,
      String(sku).trim(),
      codigo_barras ? String(codigo_barras).trim() : null,
      String(nombre).trim(),
      descripcion,
      tipo_venta,
      Number(precio_costo),
      Number(precio_costo),
      Number(precio_venta),
      Number(precio_mayoreo),
      usa_inventario ? 1 : 0,
      maneja_lotes ? 1 : 0,
      maneja_caducidad ? 1 : 0,
    ]
  );

  res.status(201).json({ id_producto: result.insertId });
});

router.put('/productos/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError('ID de producto inválido.');

  const allowed = [
    'id_departamento', 'id_marca', 'id_unidad_venta', 'id_unidad_compra',
    'sku', 'codigo_barras', 'nombre', 'descripcion', 'tipo_venta',
    'precio_costo', 'precio_venta', 'precio_mayoreo', 'usa_inventario',
    'maneja_lotes', 'maneja_caducidad', 'activo',
  ];
  const entries = Object.entries(req.body || {}).filter(([k]) => allowed.includes(k));
  if (!entries.length) throw new AppError('No se enviaron campos válidos para actualizar.');

  const setClause = entries.map(([k]) => `${k} = ?`).join(', ');
  const values = entries.map(([, v]) => v);
  values.push(id);

  const [result] = await pool.query(
    `UPDATE producto SET ${setClause} WHERE id_producto = ? AND deleted_at IS NULL`,
    values
  );
  if (!result.affectedRows) throw new AppError('Producto no encontrado.', 404);
  res.json({ ok: true, id_producto: id });
});

export default router;
