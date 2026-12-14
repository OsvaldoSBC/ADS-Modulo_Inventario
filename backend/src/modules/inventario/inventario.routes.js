import { Router } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { existeUsuario } from '../integration/integration.service.js';

const router = Router();

const TIPOS_ENTRADA = new Set(['ENTRADA_STOCK', 'AJUSTE_ENTRADA', 'TRASPASO_ENTRADA']);
const TIPOS_SALIDA = new Set(['SALIDA_VENTA', 'AJUSTE_SALIDA', 'MERMA', 'DANADO_PROVEEDOR', 'TRASPASO_SALIDA']);

// MI-CU9: Sincroniza estatus de lotes caducados / por vencer antes de consultar resumen o alertas
async function sincronizarEstatusLotes() {
  await pool.query(
    `UPDATE lote_inventario
     SET estatus = 'CADUCADO'
     WHERE fecha_caducidad IS NOT NULL AND fecha_caducidad <= CURDATE() AND cantidad_restante > 0 AND estatus <> 'CADUCADO'`
  );
  await pool.query(
    `UPDATE lote_inventario
     SET estatus = 'POR_VENCER'
     WHERE fecha_caducidad IS NOT NULL AND fecha_caducidad > CURDATE()
       AND DATEDIFF(fecha_caducidad, CURDATE()) <= 30 AND cantidad_restante > 0 AND estatus = 'VIGENTE'`
  );
}

router.get('/resumen', async (_req, res) => {
  await sincronizarEstatusLotes();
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
    `SELECT s.id_inventario, s.id_producto, p.sku, p.descripcion AS producto, p.maneja_lotes_caducidad,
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
  await sincronizarEstatusLotes();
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

// MI-CU1: Registrar entrada de lote (trigger trg_lote_no_caducado_insert bloquea fechas caducadas -> msj6)
router.post('/lotes', async (req, res) => {
  const {
    id_producto,
    id_almacen,
    id_proveedor = null,
    id_usuario = 1,
    numero_lote,
    fecha_caducidad = null,
    cantidad,
    costo_unitario = 0,
  } = req.body || {};

  const qty = Number(cantidad);
  if (!id_producto || !id_almacen || !numero_lote || !(qty > 0)) {
    throw new AppError('msj2: Campos obligatorios: id_producto, id_almacen, numero_lote y cantidad > 0.');
  }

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
    const [[stock]] = await conn.query(
      'SELECT id_inventario, stock_actual, costo_promedio FROM inventario_stock WHERE id_producto = ? AND id_almacen = ? FOR UPDATE',
      [id_producto, id_almacen]
    );

    const [loteRes] = await conn.query(
      `INSERT INTO lote_inventario
        (id_inventario, id_producto, id_almacen, id_proveedor, numero_lote, fecha_ingreso,
         fecha_caducidad, cantidad_inicial, cantidad_restante, costo_unitario, estatus)
       VALUES (?, ?, ?, ?, ?, CURDATE(), ?, ?, ?, ?, 'VIGENTE')`,
      [stock.id_inventario, id_producto, id_almacen, id_proveedor || null, String(numero_lote).trim(), fecha_caducidad || null, qty, qty, Number(costo_unitario)]
    );

    const anterior = Number(stock.stock_actual);
    const posterior = Number((anterior + qty).toFixed(3));
    const costoMov = Number(costo_unitario) > 0 ? Number(costo_unitario) : Number(stock.costo_promedio);
    const nuevoProm = posterior > 0 ? (anterior * Number(stock.costo_promedio) + qty * costoMov) / posterior : costoMov;

    await conn.query('UPDATE inventario_stock SET stock_actual = ?, costo_promedio = ? WHERE id_inventario = ?', [
      posterior,
      nuevoProm,
      stock.id_inventario,
    ]);

    await conn.query(
      `INSERT INTO movimiento_inventario
        (id_inventario, id_producto, id_almacen, id_lote, id_usuario, tipo_movimiento, naturaleza,
         cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
       VALUES (?, ?, ?, ?, ?, 'ENTRADA_STOCK', 'ENTRADA', ?, ?, ?, ?, ?, ?, 'LOTE', ?)`,
      [
        stock.id_inventario,
        id_producto,
        id_almacen,
        loteRes.insertId,
        id_usuario,
        qty,
        anterior,
        posterior,
        costoMov,
        Number((qty * costoMov).toFixed(2)),
        `Entrada de lote ${numero_lote}`,
        loteRes.insertId,
      ]
    );

    await conn.commit();
    res.status(201).json({
      id_lote: loteRes.insertId,
      stock_anterior: anterior,
      stock_nuevo: posterior,
      mensaje: 'msj8: Entrada de stock y lote registrada con éxito.',
    });
  } catch (err) {
    await conn.rollback();
    if (err?.sqlState === '45000') throw new AppError(err.message, 409);
    throw err;
  } finally {
    conn.release();
  }
});

router.get('/movimientos', async (req, res) => {
  const limit = Math.min(Number(req.query.limit || 100), 500);
  const [rows] = await pool.query(
    `SELECT m.id_movimiento, m.fecha_movimiento, m.tipo_movimiento, m.naturaleza,
            m.cantidad, m.stock_anterior, m.stock_nuevo, m.costo_unitario, m.importe_total,
            m.motivo, m.referencia_tipo, m.referencia_id,
            p.sku, p.descripcion AS producto,
            a.nombre AS almacen,
            l.numero_lote,
            u.nombre_completo AS usuario
     FROM movimiento_inventario m
     JOIN producto p ON p.id_producto = m.id_producto
     JOIN almacen a ON a.id_almacen = m.id_almacen
     LEFT JOIN lote_inventario l ON l.id_lote = m.id_lote
     LEFT JOIN int_usuario u ON u.id_usuario = m.id_usuario
     ORDER BY m.fecha_movimiento DESC, m.id_movimiento DESC
     LIMIT ?`,
    [limit]
  );
  res.json(rows);
});

// MI-CU8 / MI-CU32 / MI-RN1 / MI-RN3 (PEPS con SELECT ... FOR UPDATE)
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
    throw new AppError('msj2: Campos obligatorios inválidos (id_producto, id_almacen, id_usuario, tipo_movimiento, cantidad > 0).');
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

    const [[prod]] = await conn.query(
      'SELECT id_producto, usa_inventario, maneja_lotes_caducidad FROM producto WHERE id_producto = ?',
      [id_producto]
    );
    if (!prod) throw new AppError('Producto no encontrado.', 404);
    if (!prod.usa_inventario) throw new AppError('msj7: Este producto no tiene habilitado el control de inventario.', 409);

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
    const stock = stockRows[0];
    const anterior = Number(stock.stock_actual);
    const posterior = Number((naturaleza === 'ENTRADA' ? anterior + qty : anterior - qty).toFixed(3));
    if (posterior < 0) {
      throw new AppError(`msj3: Stock insuficiente. Existencia actual: ${anterior}, salida solicitada: ${qty}.`, 409);
    }

    let nuevoCostoProm = Number(stock.costo_promedio);
    const costoMov = Number(costo_unitario) > 0 ? Number(costo_unitario) : nuevoCostoProm;
    if (naturaleza === 'ENTRADA' && Number(costo_unitario) > 0) {
      nuevoCostoProm =
        posterior > 0 ? (anterior * nuevoCostoProm + qty * Number(costo_unitario)) / posterior : Number(costo_unitario);
    }

    const movIds = [];

    // Si es SALIDA y el producto maneja lotes/caducidad, aplicar PEPS estricto (F1 + MI-RN3 + MI-RN5)
    if (naturaleza === 'SALIDA' && prod.maneja_lotes_caducidad && tipo_movimiento === 'SALIDA_VENTA') {
      const [lotes] = await conn.query(
        `SELECT id_lote, cantidad_restante, costo_unitario
         FROM lote_inventario
         WHERE id_producto = ? AND id_almacen = ?
           AND estatus IN ('VIGENTE','POR_VENCER')
           AND (fecha_caducidad IS NULL OR fecha_caducidad > CURDATE())
           AND cantidad_restante > 0
         ORDER BY fecha_caducidad IS NULL, fecha_caducidad ASC, fecha_ingreso ASC
         FOR UPDATE`,
        [id_producto, id_almacen]
      );
      const disponibleLotes = lotes.reduce((acc, l) => acc + Number(l.cantidad_restante), 0);
      if (disponibleLotes < qty) {
        throw new AppError(`msj3 / msj6: Stock vigente en lotes insuficiente (${disponibleLotes} disponibles, ${qty} solicitados).`, 409);
      }

      let pendiente = qty;
      let cursorStock = anterior;
      for (const lote of lotes) {
        if (pendiente <= 0) break;
        const descontar = Math.min(pendiente, Number(lote.cantidad_restante));
        const nuevoRest = Number((Number(lote.cantidad_restante) - descontar).toFixed(3));
        const nuevoEstatus = nuevoRest <= 0 ? 'AGOTADO' : null;
        if (nuevoEstatus) {
          await conn.query('UPDATE lote_inventario SET cantidad_restante = ?, estatus = ? WHERE id_lote = ?', [nuevoRest, nuevoEstatus, lote.id_lote]);
        } else {
          await conn.query('UPDATE lote_inventario SET cantidad_restante = ? WHERE id_lote = ?', [nuevoRest, lote.id_lote]);
        }
        const sigStock = Number((cursorStock - descontar).toFixed(3));
        const [m] = await conn.query(
          `INSERT INTO movimiento_inventario
            (id_inventario, id_producto, id_almacen, id_lote, id_usuario, tipo_movimiento, naturaleza,
             cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
           VALUES (?, ?, ?, ?, ?, ?, 'SALIDA', ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            stock.id_inventario, id_producto, id_almacen, lote.id_lote, id_usuario, tipo_movimiento,
            descontar, cursorStock, sigStock, Number(lote.costo_unitario) || costoMov,
            Number((descontar * (Number(lote.costo_unitario) || costoMov)).toFixed(2)),
            `${motivoLimpio} (PEPS)`, referencia_tipo, referencia_id,
          ]
        );
        movIds.push(m.insertId);
        cursorStock = sigStock;
        pendiente = Number((pendiente - descontar).toFixed(3));
      }
    } else {
      const [m] = await conn.query(
        `INSERT INTO movimiento_inventario
          (id_inventario, id_producto, id_almacen, id_usuario, tipo_movimiento, naturaleza,
           cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total,
           motivo, referencia_tipo, referencia_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          stock.id_inventario, id_producto, id_almacen, id_usuario, tipo_movimiento, naturaleza,
          qty, anterior, posterior, costoMov, Number((qty * costoMov).toFixed(2)),
          motivoLimpio, referencia_tipo, referencia_id,
        ]
      );
      movIds.push(m.insertId);
    }

    await conn.query(
      'UPDATE inventario_stock SET stock_actual = ?, costo_promedio = ? WHERE id_inventario = ?',
      [posterior, nuevoCostoProm, stock.id_inventario]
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
      id_movimiento: movIds[0],
      movimientos_peps: movIds,
      stock_anterior: anterior,
      stock_nuevo: posterior,
      costo_promedio: Number(nuevoCostoProm.toFixed(4)),
      mensaje: 'msj1: Movimiento registrado correctamente en Kardex.',
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

// MI-CU7: Traspasos entre almacenes (origen <> destino)
router.get('/traspasos', async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT t.id_traspaso, t.folio, t.observaciones, t.estado, t.fecha_traspaso,
            ao.nombre AS almacen_origen, ad.nombre AS almacen_destino,
            u.nombre_completo AS usuario,
            d.cantidad, p.sku, p.descripcion AS producto
     FROM traspaso_almacen t
     JOIN almacen ao ON ao.id_almacen = t.id_almacen_origen
     JOIN almacen ad ON ad.id_almacen = t.id_almacen_destino
     LEFT JOIN int_usuario u ON u.id_usuario = t.id_usuario_admin
     JOIN detalle_traspaso d ON d.id_traspaso = t.id_traspaso
     JOIN producto p ON p.id_producto = d.id_producto
     ORDER BY t.fecha_traspaso DESC, t.id_traspaso DESC
     LIMIT 100`
  );
  res.json(rows);
});

router.post('/traspasos', async (req, res) => {
  const { id_almacen_origen, id_almacen_destino, id_producto, id_usuario_admin = 1, cantidad, observaciones = '' } = req.body || {};
  const qty = Number(cantidad);
  if (!id_almacen_origen || !id_almacen_destino || !id_producto || !(qty > 0)) {
    throw new AppError('msj2: Campos obligatorios: origen, destino, producto y cantidad > 0.');
  }
  if (Number(id_almacen_origen) === Number(id_almacen_destino)) {
    throw new AppError('msj2: El almacén origen y destino deben ser distintos.');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (!(await existeUsuario(Number(id_usuario_admin), conn))) {
      throw new AppError(`Usuario externo (int_usuario) no encontrado: ${id_usuario_admin}`, 400);
    }

    const [[orig]] = await conn.query(
      'SELECT id_inventario, stock_actual, costo_promedio FROM inventario_stock WHERE id_producto = ? AND id_almacen = ? FOR UPDATE',
      [id_producto, id_almacen_origen]
    );
    if (!orig || Number(orig.stock_actual) < qty) {
      throw new AppError(`msj3: Stock insuficiente en almacén origen (${orig ? orig.stock_actual : 0} disponibles).`, 409);
    }

    await conn.query(
      'INSERT IGNORE INTO inventario_stock (id_producto, id_almacen, stock_actual, costo_promedio) VALUES (?, ?, 0, ?)',
      [id_producto, id_almacen_destino, orig.costo_promedio]
    );
    const [[dest]] = await conn.query(
      'SELECT id_inventario, stock_actual, costo_promedio FROM inventario_stock WHERE id_producto = ? AND id_almacen = ? FOR UPDATE',
      [id_producto, id_almacen_destino]
    );

    const folio = `TR-${Date.now().toString().slice(-8)}`;
    const [tr] = await conn.query(
      `INSERT INTO traspaso_almacen (id_almacen_origen, id_almacen_destino, id_usuario_admin, folio, observaciones, estado)
       VALUES (?, ?, ?, ?, ?, 'COMPLETADO')`,
      [id_almacen_origen, id_almacen_destino, id_usuario_admin, folio, String(observaciones || '').trim() || null]
    );
    await conn.query(
      'INSERT INTO detalle_traspaso (id_traspaso, id_producto, cantidad) VALUES (?, ?, ?)',
      [tr.insertId, id_producto, qty]
    );

    const origAnt = Number(orig.stock_actual);
    const origNuevo = Number((origAnt - qty).toFixed(3));
    const destAnt = Number(dest.stock_actual);
    const destNuevo = Number((destAnt + qty).toFixed(3));
    const costo = Number(orig.costo_promedio);

    await conn.query('UPDATE inventario_stock SET stock_actual = ? WHERE id_inventario = ?', [origNuevo, orig.id_inventario]);
    await conn.query('UPDATE inventario_stock SET stock_actual = ?, costo_promedio = ? WHERE id_inventario = ?', [destNuevo, costo, dest.id_inventario]);

    await conn.query(
      `INSERT INTO movimiento_inventario
        (id_inventario, id_producto, id_almacen, id_usuario, tipo_movimiento, naturaleza,
         cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
       VALUES (?, ?, ?, ?, 'TRASPASO_SALIDA', 'SALIDA', ?, ?, ?, ?, ?, ?, 'TRASPASO', ?)`,
      [orig.id_inventario, id_producto, id_almacen_origen, id_usuario_admin, qty, origAnt, origNuevo, costo, Number((qty * costo).toFixed(2)), `Traspaso ${folio} (salida)`, tr.insertId]
    );
    await conn.query(
      `INSERT INTO movimiento_inventario
        (id_inventario, id_producto, id_almacen, id_usuario, tipo_movimiento, naturaleza,
         cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
       VALUES (?, ?, ?, ?, 'TRASPASO_ENTRADA', 'ENTRADA', ?, ?, ?, ?, ?, ?, 'TRASPASO', ?)`,
      [dest.id_inventario, id_producto, id_almacen_destino, id_usuario_admin, qty, destAnt, destNuevo, costo, Number((qty * costo).toFixed(2)), `Traspaso ${folio} (entrada)`, tr.insertId]
    );

    await conn.commit();
    res.status(201).json({
      id_traspaso: tr.insertId,
      folio,
      origen_nuevo: origNuevo,
      destino_nuevo: destNuevo,
      mensaje: 'msj1: Traspaso completado y registrado en Kardex.',
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

router.get('/alertas', async (_req, res) => {
  await sincronizarEstatusLotes();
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
