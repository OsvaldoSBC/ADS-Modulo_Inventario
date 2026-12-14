import { Router } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { existeUsuario } from '../integration/integration.service.js';

const router = Router();

const TIPOS_ENTRADA = new Set(['ENTRADA_STOCK', 'AJUSTE_ENTRADA', 'TRASPASO_ENTRADA']);
const TIPOS_SALIDA = new Set(['SALIDA_VENTA', 'AJUSTE_SALIDA', 'MERMA', 'DANADO_PROVEEDOR', 'TRASPASO_SALIDA']);

router.get('/resumen', async (_req, res) => {
  const [[[prodCount]], [[stockAgg]], [[alertCount]], [[lotesCount]]] = await Promise.all([
    pool.query('SELECT COUNT(*) AS total_productos FROM producto WHERE activo = 1'),
    pool.query(
      `SELECT COUNT(*) AS total_registros,
              COALESCE(SUM(stock_actual * costo_promedio), 0) AS valor_inventario,
              SUM(CASE WHEN stock_minimo > 0 AND stock_actual <= stock_minimo THEN 1 ELSE 0 END) AS bajo_minimo
       FROM inventario_stock`
    ),
    pool.query('SELECT COUNT(*) AS alertas_pendientes FROM alerta_inventario WHERE atendida = 0'),
    pool.query("SELECT COUNT(*) AS lotes_por_vencer FROM lote_inventario WHERE estatus IN ('POR_VENCER','CADUCADO') AND cantidad_restante > 0"),
  ]);

  res.json({
    total_productos: prodCount.total_productos,
    valor_inventario: Number(Number(stockAgg.valor_inventario || 0).toFixed(2)),
    bajo_minimo: Number(stockAgg.bajo_minimo || 0),
    alertas_pendientes: Number(alertCount.alertas_pendientes || 0),
    lotes_por_vencer: Number(lotesCount.lotes_por_vencer || 0),
  });
});

router.get('/almacenes', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT a.id_almacen, a.id_sucursal, s.nombre AS sucursal, a.codigo, a.nombre,
            a.ubicacion, a.permite_venta_pos, a.activo
     FROM almacen a
     LEFT JOIN int_sucursal s ON s.id_sucursal = a.id_sucursal
     ORDER BY a.id_almacen`
  );
  res.json(rows);
});

router.get('/stock', async (req, res) => {
  const idAlmacen = req.query.id_almacen ? Number(req.query.id_almacen) : null;
  const soloBajo = req.query.solo_bajo === '1';
  const params = [];
  const clauses = [];

  if (idAlmacen) {
    clauses.push('s.id_almacen = ?');
    params.push(idAlmacen);
  }
  if (soloBajo) {
    clauses.push('s.stock_minimo > 0 AND s.stock_actual <= s.stock_minimo');
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT s.id_inventario, s.id_producto, p.sku, p.descripcion AS producto,
            s.id_almacen, a.nombre AS almacen,
            s.stock_actual, s.stock_minimo, s.stock_maximo, s.costo_promedio,
            s.ultima_actualizacion,
            (s.stock_minimo > 0 AND s.stock_actual <= s.stock_minimo) AS bajo_minimo
     FROM inventario_stock s
     JOIN producto p ON p.id_producto = s.id_producto
     JOIN almacen a ON a.id_almacen = s.id_almacen
     ${where}
     ORDER BY a.nombre, p.descripcion`,
    params
  );
  res.json(rows);
});

router.get('/lotes', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT l.id_lote, l.numero_lote, l.fecha_ingreso, l.fecha_caducidad,
            l.cantidad_inicial, l.cantidad_restante, l.costo_unitario, l.estatus,
            p.sku, p.descripcion AS producto,
            a.nombre AS almacen,
            pr.nombre_comercial AS proveedor
     FROM lote_inventario l
     JOIN producto p ON p.id_producto = l.id_producto
     JOIN almacen a ON a.id_almacen = l.id_almacen
     LEFT JOIN proveedor pr ON pr.id_proveedor = l.id_proveedor
     ORDER BY l.fecha_caducidad IS NULL, l.fecha_caducidad ASC, l.fecha_ingreso ASC`
  );
  res.json(rows);
});

router.get('/movimientos', async (req, res) => {
  const limit = Math.min(Number(req.query.limit || 100), 500);
  const [rows] = await pool.query(
    `SELECT m.id_movimiento, m.fecha_movimiento, m.tipo_movimiento, m.naturaleza,
            m.cantidad, m.stock_anterior, m.stock_nuevo, m.costo_unitario, m.importe_total,
            m.motivo, m.referencia_tipo, m.referencia_id,
            p.sku, p.descripcion AS producto,
            a.nombre AS almacen,
            u.nombre_completo AS usuario
     FROM movimiento_inventario m
     JOIN producto p ON p.id_producto = m.id_producto
     JOIN almacen a ON a.id_almacen = m.id_almacen
     LEFT JOIN int_usuario u ON u.id_usuario = m.id_usuario
     ORDER BY m.fecha_movimiento DESC, m.id_movimiento DESC
     LIMIT ?`,
    [limit]
  );
  res.json(rows);
});

router.post('/movimientos', async (req, res) => {
  const {
    id_producto,
    id_almacen,
    id_usuario,
    tipo_movimiento,
    cantidad,
    costo_unitario = 0,
    motivo = 'Movimiento manual',
    referencia_tipo = null,
    referencia_id = null,
  } = req.body || {};

  const qty = Number(cantidad);
  if (!id_producto || !id_almacen || !id_usuario || !tipo_movimiento || !(qty > 0)) {
    throw new AppError('Campos obligatorios inválidos: id_producto, id_almacen, id_usuario, tipo_movimiento y cantidad > 0.');
  }

  let naturaleza;
  if (TIPOS_ENTRADA.has(tipo_movimiento)) naturaleza = 'ENTRADA';
  else if (TIPOS_SALIDA.has(tipo_movimiento)) naturaleza = 'SALIDA';
  else throw new AppError(`Tipo de movimiento no soportado: ${tipo_movimiento}`);

  const motivoLimpio = String(motivo || '').trim() || 'Movimiento manual';

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    if (!(await existeUsuario(Number(id_usuario), conn))) {
      throw new AppError(`Usuario externo (int_usuario) no encontrado: ${id_usuario}`, 400);
    }

    await conn.query(
      `INSERT IGNORE INTO inventario_stock (id_producto, id_almacen, stock_actual, costo_promedio)
       VALUES (?, ?, 0, ?)`,
      [id_producto, id_almacen, Number(costo_unitario)]
    );

    const [stockRows] = await conn.query(
      `SELECT id_inventario, stock_actual, stock_minimo, costo_promedio
       FROM inventario_stock
       WHERE id_producto = ? AND id_almacen = ?
       FOR UPDATE`,
      [id_producto, id_almacen]
    );
    if (!stockRows.length) throw new AppError('No se pudo obtener el stock.', 500);

    const stock = stockRows[0];
    const anterior = Number(stock.stock_actual);
    const posterior = naturaleza === 'ENTRADA' ? anterior + qty : anterior - qty;
    if (posterior < 0) {
      throw new AppError(`Stock insuficiente. Existencia actual: ${anterior}, salida solicitada: ${qty}.`, 409);
    }

    let nuevoCostoProm = Number(stock.costo_promedio);
    const costoMov = Number(costo_unitario) > 0 ? Number(costo_unitario) : nuevoCostoProm;
    if (naturaleza === 'ENTRADA' && Number(costo_unitario) > 0) {
      nuevoCostoProm =
        posterior > 0 ? (anterior * nuevoCostoProm + qty * Number(costo_unitario)) / posterior : Number(costo_unitario);
    }

    await conn.query(
      `UPDATE inventario_stock
       SET stock_actual = ?, costo_promedio = ?
       WHERE id_inventario = ?`,
      [posterior, nuevoCostoProm, stock.id_inventario]
    );

    const importeTotal = Number((qty * costoMov).toFixed(2));
    const [movResult] = await conn.query(
      `INSERT INTO movimiento_inventario
        (id_inventario, id_producto, id_almacen, id_usuario, tipo_movimiento, naturaleza,
         cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total,
         motivo, referencia_tipo, referencia_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        stock.id_inventario,
        id_producto,
        id_almacen,
        id_usuario,
        tipo_movimiento,
        naturaleza,
        qty,
        anterior,
        posterior,
        costoMov,
        importeTotal,
        motivoLimpio,
        referencia_tipo,
        referencia_id,
      ]
    );

    if (Number(stock.stock_minimo) > 0 && posterior <= Number(stock.stock_minimo)) {
      await conn.query(
        `INSERT INTO alerta_inventario (id_inventario, tipo_alerta, mensaje)
         VALUES (?, 'STOCK_MINIMO', ?)`,
        [stock.id_inventario, `Existencia baja (${posterior}) respecto al mínimo (${stock.stock_minimo}).`]
      );
    }

    await conn.commit();
    res.status(201).json({
      id_movimiento: movResult.insertId,
      stock_anterior: anterior,
      stock_nuevo: posterior,
      costo_promedio: Number(nuevoCostoProm.toFixed(4)),
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

router.get('/alertas', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT al.id_alerta, al.tipo_alerta, al.mensaje, al.atendida, al.fecha_generacion, al.fecha_atencion,
            p.sku, p.descripcion AS producto, a.nombre AS almacen,
            l.numero_lote, l.fecha_caducidad
     FROM alerta_inventario al
     JOIN inventario_stock s ON s.id_inventario = al.id_inventario
     JOIN producto p ON p.id_producto = s.id_producto
     JOIN almacen a ON a.id_almacen = s.id_almacen
     LEFT JOIN lote_inventario l ON l.id_lote = al.id_lote
     ORDER BY al.atendida ASC, al.fecha_generacion DESC
     LIMIT 100`
  );
  res.json(rows);
});

router.patch('/alertas/:id/atender', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError('ID de alerta inválido.');
  const [result] = await pool.query(
    'UPDATE alerta_inventario SET atendida = 1, fecha_atencion = NOW() WHERE id_alerta = ?',
    [id]
  );
  if (!result.affectedRows) throw new AppError('Alerta no encontrada.', 404);
  res.json({ ok: true, id_alerta: id });
});

export default router;
