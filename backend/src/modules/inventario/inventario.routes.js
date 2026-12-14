import { Router } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { existeUsuario } from '../integration/integration.service.js';

const router = Router();

const TIPOS_ENTRADA = new Set(['ENTRADA_COMPRA', 'AJUSTE_ENTRADA', 'TRASPASO_ENTRADA']);
const TIPOS_SALIDA = new Set(['SALIDA_VENTA', 'AJUSTE_SALIDA', 'MERMA', 'TRASPASO_SALIDA']);

router.get('/almacenes', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT a.id_almacen, a.id_sucursal, s.nombre AS sucursal, a.codigo, a.nombre,
            a.permite_venta_pos, a.activo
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
    clauses.push('s.cantidad_existencia <= s.minimo');
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT s.id_inventario_stock, s.id_producto, p.sku, p.nombre AS producto,
            s.id_almacen, a.nombre AS almacen,
            s.cantidad_existencia, s.minimo, s.maximo, s.costo_promedio,
            s.fecha_ultimo_movimiento,
            (s.cantidad_existencia <= s.minimo) AS bajo_minimo
     FROM inventario_stock s
     JOIN producto p ON p.id_producto = s.id_producto
     JOIN almacen a ON a.id_almacen = s.id_almacen
     ${where}
     ORDER BY a.nombre, p.nombre`,
    params
  );
  res.json(rows);
});

router.get('/movimientos', async (req, res) => {
  const limit = Math.min(Number(req.query.limit || 100), 500);
  const [rows] = await pool.query(
    `SELECT m.id_movimiento, m.fecha, m.tipo, m.naturaleza, m.cantidad,
            m.existencia_anterior, m.existencia_posterior, m.costo_unitario,
            m.motivo, m.referencia_tipo, m.referencia_id,
            p.sku, p.nombre AS producto,
            a.nombre AS almacen,
            u.nombre AS usuario
     FROM movimiento_inventario m
     JOIN producto p ON p.id_producto = m.id_producto
     JOIN almacen a ON a.id_almacen = m.id_almacen
     LEFT JOIN int_usuario u ON u.id_usuario = m.id_usuario
     ORDER BY m.fecha DESC, m.id_movimiento DESC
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
    tipo,
    cantidad,
    costo_unitario = 0,
    motivo = null,
    referencia_tipo = null,
    referencia_id = null,
  } = req.body || {};

  const qty = Number(cantidad);
  if (!id_producto || !id_almacen || !id_usuario || !tipo || !(qty > 0)) {
    throw new AppError('Campos obligatorios inválidos: id_producto, id_almacen, id_usuario, tipo y cantidad > 0.');
  }

  let naturaleza;
  if (TIPOS_ENTRADA.has(tipo)) naturaleza = 'ENTRADA';
  else if (TIPOS_SALIDA.has(tipo)) naturaleza = 'SALIDA';
  else throw new AppError(`Tipo de movimiento no soportado en este endpoint: ${tipo}`);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // Validar referencia externa (int_usuario) ya que no existe FK
    if (!(await existeUsuario(Number(id_usuario), conn))) {
      throw new AppError(`Usuario externo (int_usuario) no encontrado: ${id_usuario}`, 400);
    }

    // Crear fila de stock si no existe y bloquearla
    await conn.query(
      `INSERT IGNORE INTO inventario_stock (id_producto, id_almacen, cantidad_existencia, costo_promedio)
       VALUES (?, ?, 0, ?)`,
      [id_producto, id_almacen, Number(costo_unitario)]
    );

    const [stockRows] = await conn.query(
      `SELECT id_inventario_stock, cantidad_existencia, minimo, costo_promedio
       FROM inventario_stock
       WHERE id_producto = ? AND id_almacen = ?
       FOR UPDATE`,
      [id_producto, id_almacen]
    );
    if (!stockRows.length) throw new AppError('No se pudo obtener el stock.', 500);

    const stock = stockRows[0];
    const anterior = Number(stock.cantidad_existencia);
    const posterior = naturaleza === 'ENTRADA' ? anterior + qty : anterior - qty;
    if (posterior < 0) {
      throw new AppError(`Stock insuficiente. Existencia actual: ${anterior}, salida solicitada: ${qty}.`, 409);
    }

    let nuevoCostoProm = Number(stock.costo_promedio);
    if (naturaleza === 'ENTRADA' && Number(costo_unitario) > 0) {
      nuevoCostoProm =
        posterior > 0 ? (anterior * nuevoCostoProm + qty * Number(costo_unitario)) / posterior : Number(costo_unitario);
    }

    await conn.query(
      `UPDATE inventario_stock
       SET cantidad_existencia = ?, costo_promedio = ?, fecha_ultimo_movimiento = NOW()
       WHERE id_inventario_stock = ?`,
      [posterior, nuevoCostoProm, stock.id_inventario_stock]
    );

    const [movResult] = await conn.query(
      `INSERT INTO movimiento_inventario
        (id_inventario_stock, id_producto, id_almacen, id_usuario, tipo, naturaleza,
         cantidad, existencia_anterior, existencia_posterior, costo_unitario,
         motivo, referencia_tipo, referencia_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        stock.id_inventario_stock,
        id_producto,
        id_almacen,
        id_usuario,
        tipo,
        naturaleza,
        qty,
        anterior,
        posterior,
        Number(costo_unitario) || nuevoCostoProm,
        motivo,
        referencia_tipo,
        referencia_id,
      ]
    );

    // Generar alerta de stock mínimo si aplica
    if (posterior <= Number(stock.minimo) && Number(stock.minimo) > 0) {
      await conn.query(
        `INSERT INTO alerta_inventario (id_inventario_stock, tipo, mensaje)
         VALUES (?, 'STOCK_MINIMO', ?)`,
        [stock.id_inventario_stock, `Existencia baja (${posterior}) respecto al mínimo (${stock.minimo}).`]
      );
    }

    await conn.commit();
    res.status(201).json({
      id_movimiento: movResult.insertId,
      existencia_anterior: anterior,
      existencia_posterior: posterior,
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
    `SELECT al.id_alerta, al.tipo, al.mensaje, al.atendida, al.fecha_generacion,
            p.sku, p.nombre AS producto, a.nombre AS almacen
     FROM alerta_inventario al
     JOIN inventario_stock s ON s.id_inventario_stock = al.id_inventario_stock
     JOIN producto p ON p.id_producto = s.id_producto
     JOIN almacen a ON a.id_almacen = s.id_almacen
     ORDER BY al.atendida ASC, al.fecha_generacion DESC
     LIMIT 100`
  );
  res.json(rows);
});

export default router;
