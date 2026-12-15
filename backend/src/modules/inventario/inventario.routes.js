import { Router } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { msj } from '../../utils/mensajes.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { existeUsuario } from '../integration/integration.service.js';
import { enviarArchivoTabla } from '../../utils/excel.js';

const router = Router();

const TIPOS_ENTRADA = new Set(['ENTRADA_STOCK', 'AJUSTE_ENTRADA', 'TRASPASO_ENTRADA']);
const TIPOS_SALIDA = new Set(['SALIDA_VENTA', 'AJUSTE_SALIDA', 'MERMA', 'DANADO_PROVEEDOR', 'TRASPASO_SALIDA']);

router.use(requireAuth);

// MI-CU9: Sincronización automática de lotes caducados / por vencer (<30 días) y alertas no duplicadas
async function sincronizarAlertasYCaducidades(conn = pool) {
  await conn.query(
    `UPDATE lote_inventario
     SET estatus = 'CADUCADO'
     WHERE fecha_caducidad IS NOT NULL AND fecha_caducidad <= CURDATE()
       AND cantidad_restante > 0 AND estatus <> 'CADUCADO'`
  );
  await conn.query(
    `UPDATE lote_inventario
     SET estatus = 'POR_VENCER'
     WHERE fecha_caducidad IS NOT NULL AND fecha_caducidad > CURDATE()
       AND DATEDIFF(fecha_caducidad, CURDATE()) <= 30
       AND cantidad_restante > 0 AND estatus = 'VIGENTE'`
  );

  // Alertas por lote caducado
  await conn.query(
    `INSERT INTO alerta_inventario (id_inventario, id_lote, tipo_alerta, mensaje)
     SELECT l.id_inventario, l.id_lote, 'LOTE_CADUCADO',
            CONCAT('msj6: Lote caducado ', l.numero_lote, ' de ', p.descripcion, ' (', l.cantidad_restante, ' u.).')
     FROM lote_inventario l
     JOIN producto p ON p.id_producto = l.id_producto
     WHERE l.estatus = 'CADUCADO' AND l.cantidad_restante > 0
       AND NOT EXISTS (
         SELECT 1 FROM alerta_inventario a
         WHERE a.id_lote = l.id_lote AND a.tipo_alerta = 'LOTE_CADUCADO' AND a.atendida = 0
       )`
  );

  // Alertas por lote próximo a caducar (< 30 días)
  await conn.query(
    `INSERT INTO alerta_inventario (id_inventario, id_lote, tipo_alerta, mensaje)
     SELECT l.id_inventario, l.id_lote, 'PROXIMO_CADUCAR',
            CONCAT('msj5: Lote ', l.numero_lote, ' de ', p.descripcion, ' caduca el ', DATE_FORMAT(l.fecha_caducidad, '%Y-%m-%d'), '.')
     FROM lote_inventario l
     JOIN producto p ON p.id_producto = l.id_producto
     WHERE l.estatus = 'POR_VENCER' AND l.cantidad_restante > 0
       AND NOT EXISTS (
         SELECT 1 FROM alerta_inventario a
         WHERE a.id_lote = l.id_lote AND a.tipo_alerta = 'PROXIMO_CADUCAR' AND a.atendida = 0
       )`
  );

  // Alertas por stock mínimo
  await conn.query(
    `INSERT INTO alerta_inventario (id_inventario, id_lote, tipo_alerta, mensaje)
     SELECT s.id_inventario, NULL, 'STOCK_MINIMO',
            CONCAT('msj4: ', p.descripcion, ' por debajo del mínimo en ', al.nombre, ' (', s.stock_actual, ' / ', s.stock_minimo, ').')
     FROM inventario_stock s
     JOIN producto p ON p.id_producto = s.id_producto
     JOIN almacen al ON al.id_almacen = s.id_almacen
     WHERE p.activo = 1 AND p.usa_inventario = 1
       AND s.stock_minimo > 0 AND s.stock_actual <= s.stock_minimo
       AND NOT EXISTS (
         SELECT 1 FROM alerta_inventario a
         WHERE a.id_inventario = s.id_inventario AND a.tipo_alerta = 'STOCK_MINIMO' AND a.atendida = 0
       )`
  );
}

/**
 * MI-CU33 + MI-CU32: Descuento transaccional PEPS con SELECT ... FOR UPDATE,
 * bloqueo de lotes caducados (MI-RN5 / msj6) y bitácora inmutable (MI-RN1).
 */
async function descontarPEPS({
  conn,
  idProducto,
  idAlmacen,
  cantidad,
  idUsuario,
  tipoMovimiento = 'SALIDA_VENTA',
  motivo = 'Descuento de inventario',
  referenciaTipo = null,
  referenciaId = null,
  esSalidaKit = 0,
}) {
  const qty = Number(cantidad);
  if (!(qty > 0)) throw new AppError('msj2: La cantidad a descontar debe ser mayor a 0.', 400);

  const [[prod]] = await conn.query(
    'SELECT id_producto, sku, descripcion, usa_inventario, maneja_lotes_caducidad FROM producto WHERE id_producto = ?',
    [idProducto]
  );
  if (!prod) throw new AppError(`Producto no encontrado (ID ${idProducto}).`, 404);
  if (!prod.usa_inventario) {
    throw new AppError(`msj7: ${prod.descripcion} no tiene habilitado el control de inventario.`, 409);
  }

  const [stockRows] = await conn.query(
    `SELECT id_inventario, stock_actual, stock_minimo, costo_promedio
     FROM inventario_stock
     WHERE id_producto = ? AND id_almacen = ?
     FOR UPDATE`,
    [idProducto, idAlmacen]
  );
  if (!stockRows.length) {
    throw new AppError(`msj3: Stock insuficiente para ${prod.descripcion} en el almacén seleccionado.`, 409);
  }

  const stock = stockRows[0];
  const anterior = Number(stock.stock_actual);
  const costoProm = Number(stock.costo_promedio);
  const movIds = [];
  let cursorStock = anterior;

  if (prod.maneja_lotes_caducidad) {
    const [allLots] = await conn.query(
      `SELECT id_lote, numero_lote, fecha_caducidad, cantidad_restante, costo_unitario, estatus
       FROM lote_inventario
       WHERE id_producto = ? AND id_almacen = ? AND cantidad_restante > 0
       ORDER BY fecha_caducidad IS NULL, fecha_caducidad ASC, fecha_ingreso ASC
       FOR UPDATE`,
      [idProducto, idAlmacen]
    );

    const today = new Date().toISOString().slice(0, 10);
    const lotesVigentes = allLots.filter((l) => {
      if (l.estatus === 'CADUCADO' || l.estatus === 'BLOQUEADO' || l.estatus === 'AGOTADO') return false;
      if (l.fecha_caducidad) {
        const cadStr = l.fecha_caducidad instanceof Date ? l.fecha_caducidad.toISOString().slice(0, 10) : String(l.fecha_caducidad).slice(0, 10);
        if (cadStr <= today) return false;
      }
      return true;
    });
    const lotesCaducados = allLots.filter((l) => !lotesVigentes.includes(l));

    const dispVigente = lotesVigentes.reduce((s, l) => s + Number(l.cantidad_restante), 0);
    if (dispVigente === 0 && lotesCaducados.length > 0) {
      throw new AppError(`msj6: Operación bloqueada en ${prod.descripcion}: las existencias corresponden a lotes caducados.`, 409);
    }
    if (dispVigente < qty) {
      throw new AppError(
        `msj3: Stock vigente insuficiente para ${prod.descripcion} (disponible: ${dispVigente}, solicitado: ${qty}).`,
        409
      );
    }

    let pendiente = qty;
    for (const lote of lotesVigentes) {
      if (pendiente <= 0) break;
      const descontar = Number(Math.min(pendiente, Number(lote.cantidad_restante)).toFixed(3));
      const nuevoRest = Number((Number(lote.cantidad_restante) - descontar).toFixed(3));
      if (nuevoRest <= 0) {
        await conn.query("UPDATE lote_inventario SET cantidad_restante = 0, estatus = 'AGOTADO' WHERE id_lote = ?", [lote.id_lote]);
      } else {
        await conn.query('UPDATE lote_inventario SET cantidad_restante = ? WHERE id_lote = ?', [nuevoRest, lote.id_lote]);
      }

      const sigStock = Number((cursorStock - descontar).toFixed(3));
      const costoLote = Number(lote.costo_unitario) || costoProm;
      const [m] = await conn.query(
        `INSERT INTO movimiento_inventario
          (id_inventario, id_producto, id_almacen, id_lote, id_usuario, tipo_movimiento, naturaleza,
           cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, es_salida_kit,
           motivo, referencia_tipo, referencia_id)
         VALUES (?, ?, ?, ?, ?, ?, 'SALIDA', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          stock.id_inventario,
          idProducto,
          idAlmacen,
          lote.id_lote,
          idUsuario,
          tipoMovimiento,
          descontar,
          cursorStock,
          sigStock,
          costoLote,
          Number((descontar * costoLote).toFixed(2)),
          esSalidaKit ? 1 : 0,
          `${motivo} (PEPS ${lote.numero_lote})`,
          referenciaTipo,
          referenciaId,
        ]
      );
      movIds.push(m.insertId);
      cursorStock = sigStock;
      pendiente = Number((pendiente - descontar).toFixed(3));
    }
  } else {
    if (anterior < qty) {
      throw new AppError(`msj3: Stock insuficiente para ${prod.descripcion} (actual: ${anterior}, solicitado: ${qty}).`, 409);
    }
    const sigStock = Number((anterior - qty).toFixed(3));
    const [m] = await conn.query(
      `INSERT INTO movimiento_inventario
        (id_inventario, id_producto, id_almacen, id_lote, id_usuario, tipo_movimiento, naturaleza,
         cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, es_salida_kit,
         motivo, referencia_tipo, referencia_id)
       VALUES (?, ?, ?, NULL, ?, ?, 'SALIDA', ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        stock.id_inventario,
        idProducto,
        idAlmacen,
        idUsuario,
        tipoMovimiento,
        qty,
        anterior,
        sigStock,
        costoProm,
        Number((qty * costoProm).toFixed(2)),
        esSalidaKit ? 1 : 0,
        motivo,
        referenciaTipo,
        referenciaId,
      ]
    );
    movIds.push(m.insertId);
    cursorStock = sigStock;
  }

  await conn.query('UPDATE inventario_stock SET stock_actual = ? WHERE id_inventario = ?', [cursorStock, stock.id_inventario]);

  let alertaMinimo = false;
  if (Number(stock.stock_minimo) > 0 && cursorStock <= Number(stock.stock_minimo)) {
    alertaMinimo = true;
    await conn.query(
      `INSERT INTO alerta_inventario (id_inventario, tipo_alerta, mensaje)
       SELECT ?, 'STOCK_MINIMO', ?
       FROM DUAL
       WHERE NOT EXISTS (
         SELECT 1 FROM alerta_inventario WHERE id_inventario = ? AND tipo_alerta = 'STOCK_MINIMO' AND atendida = 0
       )`,
      [stock.id_inventario, `msj4: ${prod.descripcion} alcanzó stock mínimo (${cursorStock} / ${stock.stock_minimo}).`, stock.id_inventario]
    );
  }

  return {
    stock_anterior: anterior,
    stock_nuevo: cursorStock,
    costo_promedio: costoProm,
    movIds,
    alerta_minimo: alertaMinimo,
  };
}

// ============================================================================
// RESUMEN DASHBOARD (F7 + desglose para gráfico)
// ============================================================================
router.get('/resumen', async (req, res) => {
  await sincronizarAlertasYCaducidades();

  const [[[prodCount]], [[stockAgg]], [[valNoLotes]], [[valLotes]], [[alertCount]], [[lotesCount]], [porAlmacen], [porDepto]] = await Promise.all([
    pool.query('SELECT COUNT(*) AS total_productos FROM producto WHERE activo = 1'),
    pool.query(
      `SELECT COUNT(*) AS total_registros,
              SUM(CASE WHEN stock_minimo > 0 AND stock_actual <= stock_minimo THEN 1 ELSE 0 END) AS bajo_minimo
       FROM inventario_stock s JOIN producto p ON p.id_producto = s.id_producto WHERE p.activo = 1`
    ),
    pool.query(
      `SELECT COALESCE(SUM(s.stock_actual * s.costo_promedio), 0) AS val
       FROM inventario_stock s JOIN producto p ON p.id_producto = s.id_producto
       WHERE p.activo = 1 AND p.maneja_lotes_caducidad = 0`
    ),
    pool.query(
      `SELECT COALESCE(SUM(l.cantidad_restante * l.costo_unitario), 0) AS val
       FROM lote_inventario l JOIN producto p ON p.id_producto = l.id_producto
       WHERE p.activo = 1 AND p.maneja_lotes_caducidad = 1
         AND l.estatus IN ('VIGENTE','POR_VENCER')
         AND (l.fecha_caducidad IS NULL OR l.fecha_caducidad > CURDATE())`
    ),
    pool.query('SELECT COUNT(*) AS alertas_pendientes FROM alerta_inventario WHERE atendida = 0'),
    pool.query("SELECT COUNT(*) AS lotes_por_vencer FROM lote_inventario WHERE estatus IN ('POR_VENCER','CADUCADO') AND cantidad_restante > 0"),
    pool.query(
      `SELECT a.nombre AS almacen,
              COALESCE(SUM(s.stock_actual), 0) AS unidades,
              COALESCE(SUM(s.stock_actual * s.costo_promedio), 0) AS valor
       FROM almacen a
       LEFT JOIN inventario_stock s ON s.id_almacen = a.id_almacen
       GROUP BY a.id_almacen, a.nombre
       ORDER BY a.id_almacen`
    ),
    pool.query(
      `SELECT d.nombre AS departamento,
              COALESCE(SUM(s.stock_actual), 0) AS unidades,
              COALESCE(SUM(s.stock_actual * s.costo_promedio), 0) AS valor
       FROM departamento d
       LEFT JOIN producto p ON p.id_departamento = d.id_departamento AND p.activo = 1
       LEFT JOIN inventario_stock s ON s.id_producto = p.id_producto
       GROUP BY d.id_departamento, d.nombre
       HAVING unidades > 0
       ORDER BY valor DESC`
    ),
  ]);

  const valorTotal = Number((Number(valNoLotes.val || 0) + Number(valLotes.val || 0)).toFixed(2));
  const esEmpleado = req.user.rol === 'EMPLEADO';

  res.json({
    total_productos: Number(prodCount.total_productos),
    valor_inventario: esEmpleado ? null : valorTotal,
    bajo_minimo: Number(stockAgg.bajo_minimo || 0),
    alertas_pendientes: Number(alertCount.alertas_pendientes || 0),
    lotes_por_vencer: Number(lotesCount.lotes_por_vencer || 0),
    por_almacen: porAlmacen.map((r) => ({
      almacen: r.almacen,
      unidades: Number(r.unidades),
      ...(esEmpleado ? {} : { valor: Number(Number(r.valor).toFixed(2)) }),
    })),
    por_departamento: porDepto.map((r) => ({
      departamento: r.departamento,
      unidades: Number(r.unidades),
      ...(esEmpleado ? {} : { valor: Number(Number(r.valor).toFixed(2)) }),
    })),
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
  const clauses = ['p.activo = 1'];

  if (idAlmacen) {
    clauses.push('s.id_almacen = ?');
    params.push(idAlmacen);
  }
  if (soloBajo) {
    clauses.push('s.stock_minimo > 0 AND s.stock_actual <= s.stock_minimo');
  }
  const where = `WHERE ${clauses.join(' AND ')}`;

  const [rows] = await pool.query(
    `SELECT s.id_inventario, s.id_producto, p.sku, p.descripcion AS producto, p.maneja_lotes_caducidad,
            d.nombre AS departamento,
            s.id_almacen, a.nombre AS almacen,
            s.stock_actual, s.stock_minimo, s.stock_maximo, s.costo_promedio,
            s.ultima_actualizacion,
            (s.stock_minimo > 0 AND s.stock_actual <= s.stock_minimo) AS bajo_minimo
     FROM inventario_stock s
     JOIN producto p ON p.id_producto = s.id_producto
     JOIN departamento d ON d.id_departamento = p.id_departamento
     JOIN almacen a ON a.id_almacen = s.id_almacen
     ${where}
     ORDER BY a.nombre, p.descripcion`,
    params
  );

  res.json(
    rows.map((r) => {
      if (req.user.rol === 'EMPLEADO') {
        const copy = { ...r };
        delete copy.costo_promedio;
        return copy;
      }
      return r;
    })
  );
});

router.get('/lotes', async (req, res) => {
  await sincronizarAlertasYCaducidades();
  const [rows] = await pool.query(
    `SELECT l.id_lote, l.id_producto, l.id_almacen, l.numero_lote, l.fecha_ingreso, l.fecha_caducidad,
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
  res.json(
    rows.map((r) => {
      if (req.user.rol === 'EMPLEADO') {
        const copy = { ...r };
        delete copy.costo_unitario;
        return copy;
      }
      return r;
    })
  );
});

// MI-CU1: Registrar entrada de mercancía / lote
async function registrarEntradaHandler(req, res) {
  const {
    id_producto,
    id_almacen,
    id_proveedor = null,
    numero_lote = null,
    fecha_caducidad = null,
    cantidad,
    costo_unitario = 0,
    motivo = '',
  } = req.body || {};

  const qty = Number(cantidad);
  if (!id_producto || !id_almacen || !(qty > 0)) {
    throw new AppError('msj2: Campos obligatorios: producto, almacén y cantidad > 0.', 400);
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (!(await existeUsuario(req.user.id_usuario, conn))) {
      throw new AppError('Usuario externo no activo.', 400);
    }

    const [[prod]] = await conn.query(
      'SELECT id_producto, descripcion, usa_inventario, maneja_lotes_caducidad, precio_costo FROM producto WHERE id_producto = ? AND activo = 1',
      [id_producto]
    );
    if (!prod) throw new AppError('Producto no encontrado o inactivo.', 404);
    if (!prod.usa_inventario) {
      throw new AppError('msj7: Este producto no tiene habilitado el control de inventario.', 409);
    }
    if (prod.maneja_lotes_caducidad && (!numero_lote || !String(numero_lote).trim())) {
      throw new AppError('msj2: Este producto controla lotes; captura el número de lote.', 400);
    }

    const costoMov = Number(costo_unitario) > 0 ? Number(costo_unitario) : Number(prod.precio_costo);

    await conn.query(
      `INSERT IGNORE INTO inventario_stock (id_producto, id_almacen, stock_actual, costo_promedio)
       VALUES (?, ?, 0, ?)`,
      [id_producto, id_almacen, costoMov]
    );
    const [[stock]] = await conn.query(
      'SELECT id_inventario, stock_actual, costo_promedio FROM inventario_stock WHERE id_producto = ? AND id_almacen = ? FOR UPDATE',
      [id_producto, id_almacen]
    );

    let idLote = null;
    if (numero_lote && String(numero_lote).trim()) {
      const numLote = String(numero_lote).trim();
      const [loteRes] = await conn.query(
        `INSERT INTO lote_inventario
          (id_inventario, id_producto, id_almacen, id_proveedor, numero_lote, fecha_ingreso,
           fecha_caducidad, cantidad_inicial, cantidad_restante, costo_unitario, estatus)
         VALUES (?, ?, ?, ?, ?, CURDATE(), ?, ?, ?, ?, 'VIGENTE')`,
        [stock.id_inventario, id_producto, id_almacen, id_proveedor || null, numLote, fecha_caducidad || null, qty, qty, costoMov]
      );
      idLote = loteRes.insertId;
    }

    const anterior = Number(stock.stock_actual);
    const posterior = Number((anterior + qty).toFixed(3));
    const nuevoProm = posterior > 0 ? (anterior * Number(stock.costo_promedio) + qty * costoMov) / posterior : costoMov;

    await conn.query('UPDATE inventario_stock SET stock_actual = ?, costo_promedio = ? WHERE id_inventario = ?', [
      posterior,
      nuevoProm,
      stock.id_inventario,
    ]);

    const descMotivo = String(motivo || '').trim() || (idLote ? `Entrada de lote ${numero_lote}` : 'Entrada de mercancía');
    const [movRes] = await conn.query(
      `INSERT INTO movimiento_inventario
        (id_inventario, id_producto, id_almacen, id_lote, id_usuario, tipo_movimiento, naturaleza,
         cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
       VALUES (?, ?, ?, ?, ?, 'ENTRADA_STOCK', 'ENTRADA', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        stock.id_inventario,
        id_producto,
        id_almacen,
        idLote,
        req.user.id_usuario,
        qty,
        anterior,
        posterior,
        costoMov,
        Number((qty * costoMov).toFixed(2)),
        descMotivo,
        idLote ? 'LOTE' : 'ENTRADA',
        idLote,
      ]
    );

    await conn.commit();
    res.status(201).json({
      id_lote: idLote,
      id_movimiento: movRes.insertId,
      stock_anterior: anterior,
      stock_nuevo: posterior,
      mensaje: idLote
        ? 'msj8: Entrada de stock y lote registrada con éxito en el almacén seleccionado.'
        : 'msj1: Entrada de mercancía registrada correctamente en Kardex.',
    });
  } catch (err) {
    await conn.rollback();
    if (err?.sqlState === '45000') throw new AppError(err.message, 409);
    if (err?.code === 'ER_DUP_ENTRY') throw new AppError('Ya existe ese número de lote para este producto y almacén.', 409);
    throw err;
  } finally {
    conn.release();
  }
}

router.post('/entradas', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), registrarEntradaHandler);
router.post('/lotes', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), registrarEntradaHandler);

// MI-CU2: Ajustes manuales y conteo físico (exclusivo ADMINISTRADOR)
router.get('/ajustes', requireRole('ADMINISTRADOR'), async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT aj.id_ajuste, aj.folio, aj.tipo_ajuste, aj.motivo, aj.estado, aj.fecha_ajuste,
            al.nombre AS almacen, u.nombre_completo AS usuario_admin,
            d.existencia_anterior, d.cantidad_ajustada, d.existencia_nueva,
            p.sku, p.descripcion AS producto, l.numero_lote
     FROM ajuste_inventario aj
     JOIN almacen al ON al.id_almacen = aj.id_almacen
     LEFT JOIN int_usuario u ON u.id_usuario = aj.id_usuario_admin
     JOIN detalle_ajuste_inventario d ON d.id_ajuste = aj.id_ajuste
     JOIN producto p ON p.id_producto = d.id_producto
     LEFT JOIN lote_inventario l ON l.id_lote = d.id_lote
     ORDER BY aj.fecha_ajuste DESC, aj.id_ajuste DESC
     LIMIT 100`
  );
  res.json(rows);
});

router.post('/ajustes', requireRole('ADMINISTRADOR'), async (req, res) => {
  const { id_almacen, id_producto, tipo_ajuste, cantidad, id_lote = null, motivo = '' } = req.body || {};
  const motivoLimpio = String(motivo || '').trim();
  const tiposValidos = new Set(['ENTRADA', 'SALIDA', 'CONTEO_FISICO', 'MERMA', 'DANADO_PROVEEDOR']);

  if (!id_almacen || !id_producto || !tiposValidos.has(tipo_ajuste) || !motivoLimpio || cantidad === undefined || cantidad === '') {
    throw new AppError('msj2: Faltan campos obligatorios (almacén, producto, tipo, cantidad y motivo).', 400);
  }

  const val = Number(cantidad);
  if (Number.isNaN(val) || (tipo_ajuste !== 'CONTEO_FISICO' && val <= 0) || (tipo_ajuste === 'CONTEO_FISICO' && val < 0)) {
    throw new AppError('msj2: La cantidad ingresada es inválida.', 400);
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[prod]] = await conn.query(
      'SELECT id_producto, descripcion, usa_inventario, precio_costo FROM producto WHERE id_producto = ? AND activo = 1',
      [id_producto]
    );
    if (!prod) throw new AppError('Producto no encontrado.', 404);
    if (!prod.usa_inventario) throw new AppError('msj7: Este producto no tiene habilitado el control de inventario.', 409);

    await conn.query(
      'INSERT IGNORE INTO inventario_stock (id_producto, id_almacen, stock_actual, costo_promedio) VALUES (?, ?, 0, ?)',
      [id_producto, id_almacen, prod.precio_costo]
    );
    const [[stock]] = await conn.query(
      'SELECT id_inventario, stock_actual, stock_minimo, costo_promedio FROM inventario_stock WHERE id_producto = ? AND id_almacen = ? FOR UPDATE',
      [id_producto, id_almacen]
    );

    const anterior = Number(stock.stock_actual);
    let posterior;
    let naturaleza;
    let qtyAjustada;

    if (tipo_ajuste === 'CONTEO_FISICO') {
      posterior = Number(val.toFixed(3));
      const diff = Number((posterior - anterior).toFixed(3));
      if (diff === 0) {
        throw new AppError('msj2: La existencia contada es igual a la existencia teórica; no hay variación que ajustar.', 400);
      }
      naturaleza = diff > 0 ? 'ENTRADA' : 'SALIDA';
      qtyAjustada = Math.abs(diff);
    } else if (tipo_ajuste === 'ENTRADA') {
      naturaleza = 'ENTRADA';
      qtyAjustada = Number(val.toFixed(3));
      posterior = Number((anterior + qtyAjustada).toFixed(3));
    } else {
      naturaleza = 'SALIDA';
      qtyAjustada = Number(val.toFixed(3));
      posterior = Number((anterior - qtyAjustada).toFixed(3));
    }

    if (posterior < 0) {
      throw new AppError(`msj3: Stock insuficiente. Existencia actual: ${anterior}, salida solicitada: ${qtyAjustada}.`, 409);
    }

    if (id_lote) {
      const [[lote]] = await conn.query(
        'SELECT id_lote, cantidad_restante FROM lote_inventario WHERE id_lote = ? AND id_producto = ? AND id_almacen = ? FOR UPDATE',
        [id_lote, id_producto, id_almacen]
      );
      if (!lote) throw new AppError('Lote no encontrado para este producto y almacén.', 404);
      const loteNuevo = naturaleza === 'ENTRADA'
        ? Number((Number(lote.cantidad_restante) + qtyAjustada).toFixed(3))
        : Number((Number(lote.cantidad_restante) - qtyAjustada).toFixed(3));
      if (loteNuevo < 0) throw new AppError('msj3: Stock insuficiente en el lote seleccionado.', 409);
      await conn.query(
        "UPDATE lote_inventario SET cantidad_restante = ?, estatus = IF(? <= 0, 'AGOTADO', estatus) WHERE id_lote = ?",
        [loteNuevo, loteNuevo, id_lote]
      );
    }

    const folio = `AJ-${Date.now().toString().slice(-8)}`;
    const costo = Number(stock.costo_promedio) || Number(prod.precio_costo);

    const [ajRes] = await conn.query(
      'INSERT INTO ajuste_inventario (id_almacen, id_usuario_admin, folio, tipo_ajuste, motivo, estado) VALUES (?, ?, ?, ?, ?, "APLICADO")',
      [id_almacen, req.user.id_usuario, folio, tipo_ajuste, motivoLimpio]
    );
    await conn.query(
      `INSERT INTO detalle_ajuste_inventario
        (id_ajuste, id_producto, id_lote, existencia_anterior, cantidad_ajustada, existencia_nueva, costo_unitario)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [ajRes.insertId, id_producto, id_lote || null, anterior, qtyAjustada, posterior, costo]
    );

    await conn.query('UPDATE inventario_stock SET stock_actual = ? WHERE id_inventario = ?', [posterior, stock.id_inventario]);

    const tipoKardexMap = {
      ENTRADA: 'AJUSTE_ENTRADA',
      SALIDA: 'AJUSTE_SALIDA',
      CONTEO_FISICO: 'CONTEO_FISICO',
      MERMA: 'MERMA',
      DANADO_PROVEEDOR: 'DANADO_PROVEEDOR',
    };
    await conn.query(
      `INSERT INTO movimiento_inventario
        (id_inventario, id_producto, id_almacen, id_lote, id_usuario, tipo_movimiento, naturaleza,
         cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'AJUSTE', ?)`,
      [
        stock.id_inventario,
        id_producto,
        id_almacen,
        id_lote || null,
        req.user.id_usuario,
        tipoKardexMap[tipo_ajuste],
        naturaleza,
        qtyAjustada,
        anterior,
        posterior,
        costo,
        Number((qtyAjustada * costo).toFixed(2)),
        `${folio}: ${motivoLimpio}`,
        ajRes.insertId,
      ]
    );

    let alertaMinimo = false;
    if (Number(stock.stock_minimo) > 0 && posterior <= Number(stock.stock_minimo)) {
      alertaMinimo = true;
      await conn.query(
        `INSERT INTO alerta_inventario (id_inventario, tipo_alerta, mensaje)
         SELECT ?, 'STOCK_MINIMO', ? FROM DUAL
         WHERE NOT EXISTS (SELECT 1 FROM alerta_inventario WHERE id_inventario = ? AND tipo_alerta = 'STOCK_MINIMO' AND atendida = 0)`,
        [stock.id_inventario, `msj4: ${prod.descripcion} descendió al mínimo (${posterior} / ${stock.stock_minimo}).`, stock.id_inventario]
      );
    }

    await conn.commit();
    res.status(201).json({
      id_ajuste: ajRes.insertId,
      folio,
      existencia_anterior: anterior,
      existencia_nueva: posterior,
      alerta_minimo: alertaMinimo,
      mensaje: alertaMinimo
        ? 'msj1: Ajuste registrado en Kardex. (msj4: Producto alcanzó stock mínimo)'
        : 'msj1: Movimiento de inventario registrado correctamente en la bitácora (Kardex).',
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

// MI-CU3: Productos bajo en inventario (usando existencia vigente F1 excluyendo lotes caducados)
async function consultarBajoMinimo({ id_almacen, id_departamento }) {
  await sincronizarAlertasYCaducidades();
  const params = [];
  const clauses = ['p.activo = 1', 'p.usa_inventario = 1', 's.stock_minimo > 0'];
  if (id_almacen) {
    clauses.push('s.id_almacen = ?');
    params.push(Number(id_almacen));
  }
  if (id_departamento) {
    clauses.push('p.id_departamento = ?');
    params.push(Number(id_departamento));
  }
  const [rows] = await pool.query(
    `SELECT s.id_inventario, p.sku, p.descripcion, p.maneja_lotes_caducidad,
            a.nombre AS almacen, d.nombre AS departamento,
            s.stock_actual, s.stock_minimo, s.stock_maximo,
            COALESCE((
              SELECT SUM(l.cantidad_restante)
              FROM lote_inventario l
              WHERE l.id_inventario = s.id_inventario
                AND l.estatus IN ('VIGENTE','POR_VENCER')
                AND (l.fecha_caducidad IS NULL OR l.fecha_caducidad > CURDATE())
            ), 0) AS stock_lotes_vigentes,
            MAX(CASE WHEN cb.es_principal = 1 THEN cb.codigo END) AS codigo_barras
     FROM inventario_stock s
     JOIN producto p ON p.id_producto = s.id_producto
     JOIN almacen a ON a.id_almacen = s.id_almacen
     JOIN departamento d ON d.id_departamento = p.id_departamento
     LEFT JOIN codigo_barras_producto cb ON cb.id_producto = p.id_producto AND cb.activo = 1
     WHERE ${clauses.join(' AND ')}
     GROUP BY s.id_inventario, p.sku, p.descripcion, p.maneja_lotes_caducidad, a.nombre, d.nombre, s.stock_actual, s.stock_minimo, s.stock_maximo`,
    params
  );

  return rows
    .map((r) => {
      const existencia_vigente = r.maneja_lotes_caducidad ? Number(r.stock_lotes_vigentes) : Number(r.stock_actual);
      const min = Number(r.stock_minimo);
      const max = Number(r.stock_maximo);
      const sugerencia_pedido = Number(Math.max(max - existencia_vigente, min - existencia_vigente, 0).toFixed(3));
      return {
        id_inventario: r.id_inventario,
        sku: r.sku,
        codigo_barras: r.codigo_barras,
        descripcion: r.descripcion,
        almacen: r.almacen,
        departamento: r.departamento,
        stock_actual: existencia_vigente,
        stock_minimo: min,
        stock_maximo: max,
        sugerencia_pedido,
      };
    })
    .filter((r) => r.stock_actual <= r.stock_minimo)
    .sort((a, b) => (b.stock_minimo - b.stock_actual) - (a.stock_minimo - a.stock_actual));
}

router.get('/bajo-minimo', async (req, res) => {
  const items = await consultarBajoMinimo(req.query);
  res.json(items);
});

router.get('/bajo-minimo/export', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), async (req, res) => {
  const items = await consultarBajoMinimo(req.query);
  if (!items.length) throw new AppError('msj9: No hay productos por debajo del mínimo.', 404);
  await enviarArchivoTabla(res, {
    formato: req.query.formato || 'xlsx',
    filenameBase: 'productos_bajo_minimo',
    sheetName: 'Stock Bajo Mínimo',
    columns: [
      { header: 'SKU', key: 'sku', width: 15 },
      { header: 'Código Barras', key: 'codigo_barras', width: 18 },
      { header: 'Descripción', key: 'descripcion', width: 32 },
      { header: 'Almacén', key: 'almacen', width: 22 },
      { header: 'Departamento', key: 'departamento', width: 20 },
      { header: 'Existencia Vigente', key: 'stock_actual', width: 16, numFmt: '0.000' },
      { header: 'Mínimo', key: 'stock_minimo', width: 12, numFmt: '0.000' },
      { header: 'Máximo', key: 'stock_maximo', width: 12, numFmt: '0.000' },
      { header: 'Sugerido Pedir', key: 'sugerencia_pedido', width: 16, numFmt: '0.000' },
    ],
    rows: items,
  });
});

// MI-CU4: Reporte valuado de inventario (excluye caducados por F1/F7, desglose lotes opcional, bloquea EMPLEADO)
async function consultarReporteValuado({ id_almacen, id_departamento, incluir_lotes }) {
  await sincronizarAlertasYCaducidades();
  const params = [];
  const clauses = ['p.activo = 1', 'p.usa_inventario = 1'];
  if (id_almacen) {
    clauses.push('s.id_almacen = ?');
    params.push(Number(id_almacen));
  }
  if (id_departamento) {
    clauses.push('p.id_departamento = ?');
    params.push(Number(id_departamento));
  }

  const [rows] = await pool.query(
    `SELECT s.id_inventario, p.sku, p.descripcion, p.maneja_lotes_caducidad,
            a.nombre AS almacen, d.nombre AS departamento,
            s.stock_actual, s.costo_promedio, p.precio_venta,
            COALESCE((
              SELECT SUM(l.cantidad_restante)
              FROM lote_inventario l
              WHERE l.id_inventario = s.id_inventario
                AND l.estatus IN ('VIGENTE','POR_VENCER')
                AND (l.fecha_caducidad IS NULL OR l.fecha_caducidad > CURDATE())
            ), 0) AS stock_lotes_vigentes,
            COALESCE((
              SELECT SUM(l.cantidad_restante * l.costo_unitario)
              FROM lote_inventario l
              WHERE l.id_inventario = s.id_inventario
                AND l.estatus IN ('VIGENTE','POR_VENCER')
                AND (l.fecha_caducidad IS NULL OR l.fecha_caducidad > CURDATE())
            ), 0) AS valor_lotes_vigentes
     FROM inventario_stock s
     JOIN producto p ON p.id_producto = s.id_producto
     JOIN almacen a ON a.id_almacen = s.id_almacen
     JOIN departamento d ON d.id_departamento = p.id_departamento
     WHERE ${clauses.join(' AND ')}
     ORDER BY a.nombre, p.descripcion`,
    params
  );

  const wantLotes = incluir_lotes === '1' || incluir_lotes === 'true';
  const lotesPorInv = new Map();
  if (wantLotes && rows.length) {
    const [lotes] = await pool.query(
      `SELECT id_inventario, numero_lote, fecha_caducidad, cantidad_restante, costo_unitario, estatus
       FROM lote_inventario
       WHERE estatus IN ('VIGENTE','POR_VENCER')
         AND (fecha_caducidad IS NULL OR fecha_caducidad > CURDATE())
         AND cantidad_restante > 0
       ORDER BY fecha_caducidad ASC, fecha_ingreso ASC`
    );
    for (const l of lotes) {
      const k = Number(l.id_inventario);
      if (!lotesPorInv.has(k)) lotesPorInv.set(k, []);
      lotesPorInv.get(k).push(l);
    }
  }

  const items = rows.map((r) => {
    const existencia_vigente = r.maneja_lotes_caducidad ? Number(r.stock_lotes_vigentes) : Number(r.stock_actual);
    const valor_valuado = r.maneja_lotes_caducidad
      ? Number(Number(r.valor_lotes_vigentes).toFixed(2))
      : Number((existencia_vigente * Number(r.costo_promedio)).toFixed(2));
    return {
      id_inventario: r.id_inventario,
      sku: r.sku,
      descripcion: r.descripcion,
      almacen: r.almacen,
      departamento: r.departamento,
      costo_promedio: Number(r.costo_promedio),
      precio_venta: Number(r.precio_venta),
      existencia_vigente,
      valor_valuado,
      ...(wantLotes ? { lotes_vigentes: lotesPorInv.get(Number(r.id_inventario)) || [] } : {}),
    };
  });

  const total_unidades = Number(items.reduce((acc, x) => acc + x.existencia_vigente, 0).toFixed(3));
  const total_valor = Number(items.reduce((acc, x) => acc + x.valor_valuado, 0).toFixed(2));

  return { items, total_unidades, total_valor };
}

router.get('/reporte-valuado', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), async (req, res) => {
  res.json(await consultarReporteValuado(req.query));
});

router.get('/reporte-valuado/export', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), async (req, res) => {
  const data = await consultarReporteValuado(req.query);
  if (!data.items.length) throw new AppError('msj9: Sin registros para exportar.', 404);
  await enviarArchivoTabla(res, {
    formato: req.query.formato || 'xlsx',
    filenameBase: 'reporte_valuado_inventario',
    sheetName: 'Inventario Valuado',
    columns: [
      { header: 'SKU', key: 'sku', width: 15 },
      { header: 'Producto', key: 'descripcion', width: 32 },
      { header: 'Almacén', key: 'almacen', width: 22 },
      { header: 'Departamento', key: 'departamento', width: 20 },
      { header: 'Costo Promedio', key: 'costo_promedio', width: 15, numFmt: '$#,##0.00' },
      { header: 'Precio Venta', key: 'precio_venta', width: 14, numFmt: '$#,##0.00' },
      { header: 'Existencia Vigente', key: 'existencia_vigente', width: 18, numFmt: '0.000' },
      { header: 'Valor Valuado', key: 'valor_valuado', width: 16, numFmt: '$#,##0.00' },
    ],
    rows: data.items,
  });
});

// MI-CU5: Reporte operativo de movimientos
async function consultarReporteMovimientos(query) {
  const hoy = new Date().toISOString().slice(0, 10);
  const fechaInicio = String(query.fecha_inicio || '2020-01-01');
  const fechaFin = String(query.fecha_fin || hoy);
  if (fechaInicio > fechaFin) {
    throw new AppError(msj('msj19', 'fecha inicial > fecha final'), 400);
  }

  const params = [fechaInicio, fechaFin];
  const clauses = ['DATE(m.fecha_movimiento) >= ?', 'DATE(m.fecha_movimiento) <= ?'];

  if (query.id_almacen) {
    clauses.push('m.id_almacen = ?');
    params.push(Number(query.id_almacen));
  }
  if (query.id_usuario) {
    clauses.push('m.id_usuario = ?');
    params.push(Number(query.id_usuario));
  }
  if (query.id_departamento) {
    clauses.push('p.id_departamento = ?');
    params.push(Number(query.id_departamento));
  }
  const grupo = String(query.tipo_grupo || 'TODOS').toUpperCase();
  if (grupo === 'ENTRADAS') clauses.push("m.tipo_movimiento = 'ENTRADA_STOCK'");
  else if (grupo === 'SALIDAS_VENTA') clauses.push("m.tipo_movimiento = 'SALIDA_VENTA'");
  else if (grupo === 'AJUSTES') clauses.push("m.tipo_movimiento IN ('AJUSTE_ENTRADA','AJUSTE_SALIDA','CONTEO_FISICO','MERMA','DANADO_PROVEEDOR')");
  else if (grupo === 'TRASPASOS') clauses.push("m.tipo_movimiento IN ('TRASPASO_SALIDA','TRASPASO_ENTRADA')");

  const [rows] = await pool.query(
    `SELECT m.id_movimiento, m.fecha_movimiento, m.tipo_movimiento, m.naturaleza,
            m.cantidad, m.stock_anterior, m.stock_nuevo, m.costo_unitario, m.importe_total,
            m.motivo, m.es_salida_kit,
            a.nombre AS almacen, p.sku, p.descripcion AS producto, d.nombre AS departamento,
            u.nombre_completo AS responsable, u.rol AS rol_responsable
     FROM movimiento_inventario m
     JOIN almacen a ON a.id_almacen = m.id_almacen
     JOIN producto p ON p.id_producto = m.id_producto
     JOIN departamento d ON d.id_departamento = p.id_departamento
     LEFT JOIN int_usuario u ON u.id_usuario = m.id_usuario
     WHERE ${clauses.join(' AND ')}
     ORDER BY m.fecha_movimiento DESC, m.id_movimiento DESC
     LIMIT 500`,
    params
  );
  return rows;
}

router.get('/reporte-movimientos', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), async (req, res) => {
  res.json(await consultarReporteMovimientos(req.query));
});

router.get('/reporte-movimientos/export', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), async (req, res) => {
  const rows = await consultarReporteMovimientos(req.query);
  if (!rows.length) throw new AppError('msj9: Sin movimientos en el periodo seleccionado.', 404);
  await enviarArchivoTabla(res, {
    formato: req.query.formato || 'xlsx',
    filenameBase: 'reporte_movimientos_inventario',
    sheetName: 'Movimientos',
    columns: [
      { header: 'Fecha', key: 'fecha_movimiento', width: 22 },
      { header: 'Almacén', key: 'almacen', width: 20 },
      { header: 'SKU', key: 'sku', width: 14 },
      { header: 'Producto', key: 'producto', width: 30 },
      { header: 'Departamento', key: 'departamento', width: 18 },
      { header: 'Tipo', key: 'tipo_movimiento', width: 18 },
      { header: 'Había', key: 'stock_anterior', width: 12, numFmt: '0.000' },
      { header: 'Cantidad', key: 'cantidad', width: 12, numFmt: '0.000' },
      { header: 'Hay', key: 'stock_nuevo', width: 12, numFmt: '0.000' },
      { header: 'Responsable', key: 'responsable', width: 20 },
      { header: 'Rol', key: 'rol_responsable', width: 18 },
      { header: 'Motivo', key: 'motivo', width: 30 },
    ],
    rows,
  });
});

// MI-CU6: Kardex por producto
async function consultarKardex(query) {
  const { id_producto, codigo, id_almacen, fecha_inicio, fecha_fin } = query;
  if (!id_producto && !String(codigo || '').trim()) {
    throw new AppError('msj2: Selecciona un producto o captura su código para consultar el Kardex.', 400);
  }
  if (fecha_inicio && fecha_fin && String(fecha_inicio) > String(fecha_fin)) {
    throw new AppError(msj('msj19', 'rango de fechas inválido'), 400);
  }

  let prod;
  if (id_producto) {
    const [[p]] = await pool.query('SELECT id_producto, sku, descripcion FROM producto WHERE id_producto = ?', [Number(id_producto)]);
    prod = p;
  } else {
    const q = String(codigo).trim();
    const [[p]] = await pool.query(
      `SELECT p.id_producto, p.sku, p.descripcion
       FROM producto p
       LEFT JOIN codigo_barras_producto cb ON cb.id_producto = p.id_producto
       WHERE p.sku = ? OR cb.codigo = ?
       LIMIT 1`,
      [q, q]
    );
    prod = p;
  }
  if (!prod) throw new AppError('msj9: Producto no encontrado.', 404);

  const params = [prod.id_producto];
  const clauses = ['m.id_producto = ?'];
  if (id_almacen) {
    clauses.push('m.id_almacen = ?');
    params.push(Number(id_almacen));
  }
  if (fecha_inicio) {
    clauses.push('DATE(m.fecha_movimiento) >= ?');
    params.push(String(fecha_inicio));
  }
  if (fecha_fin) {
    clauses.push('DATE(m.fecha_movimiento) <= ?');
    params.push(String(fecha_fin));
  }

  const [rows] = await pool.query(
    `SELECT m.id_movimiento, m.fecha_movimiento, m.tipo_movimiento, m.naturaleza,
            m.cantidad, m.stock_anterior, m.stock_nuevo, m.costo_unitario, m.importe_total,
            m.es_salida_kit, m.motivo, a.nombre AS almacen, l.numero_lote, u.nombre_completo AS responsable
     FROM movimiento_inventario m
     JOIN almacen a ON a.id_almacen = m.id_almacen
     LEFT JOIN lote_inventario l ON l.id_lote = m.id_lote
     LEFT JOIN int_usuario u ON u.id_usuario = m.id_usuario
     WHERE ${clauses.join(' AND ')}
     ORDER BY m.fecha_movimiento ASC, m.id_movimiento ASC`,
    params
  );

  const movimientos = rows.map((r) => ({
    ...r,
    entrada_cantidad: r.naturaleza === 'ENTRADA' ? Number(r.cantidad) : 0,
    entrada_total: r.naturaleza === 'ENTRADA' ? Number(r.importe_total) : 0,
    salida_cantidad: r.naturaleza === 'SALIDA' ? Number(r.cantidad) : 0,
    salida_total: r.naturaleza === 'SALIDA' ? Number(r.importe_total) : 0,
  }));

  return { producto: prod, movimientos };
}

router.get('/kardex', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), async (req, res) => {
  res.json(await consultarKardex(req.query));
});

router.get('/kardex/export', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), async (req, res) => {
  const data = await consultarKardex(req.query);
  if (!data.movimientos.length) throw new AppError('msj9: El producto no tiene movimientos en el periodo.', 404);
  await enviarArchivoTabla(res, {
    formato: req.query.formato || 'xlsx',
    filenameBase: `kardex_${data.producto.sku}`,
    sheetName: `Kardex ${data.producto.sku}`,
    columns: [
      { header: 'Fecha', key: 'fecha_movimiento', width: 22 },
      { header: 'Almacén', key: 'almacen', width: 20 },
      { header: 'Tipo', key: 'tipo_movimiento', width: 18 },
      { header: 'Lote', key: 'numero_lote', width: 16 },
      { header: 'Motivo', key: 'motivo', width: 30 },
      { header: 'Entrada Cant.', key: 'entrada_cantidad', width: 14, numFmt: '0.000' },
      { header: 'Entrada $', key: 'entrada_total', width: 14, numFmt: '$#,##0.00' },
      { header: 'Salida Cant.', key: 'salida_cantidad', width: 14, numFmt: '0.000' },
      { header: 'Salida $', key: 'salida_total', width: 14, numFmt: '$#,##0.00' },
      { header: 'Costo Unit.', key: 'costo_unitario', width: 14, numFmt: '$#,##0.00' },
      { header: 'Saldo Cant.', key: 'stock_nuevo', width: 14, numFmt: '0.000' },
      { header: 'Kit', key: 'es_salida_kit', width: 6 },
      { header: 'Responsable', key: 'responsable', width: 20 },
    ],
    rows: data.movimientos,
  });
});

// Movimientos generales (Kardex completo)
router.get('/movimientos', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), async (req, res) => {
  const limit = Math.min(Number(req.query.limit || 100), 500);
  const [rows] = await pool.query(
    `SELECT m.id_movimiento, m.fecha_movimiento, m.tipo_movimiento, m.naturaleza,
            m.cantidad, m.stock_anterior, m.stock_nuevo, m.costo_unitario, m.importe_total,
            m.es_salida_kit, m.motivo, m.referencia_tipo, m.referencia_id,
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

router.post('/movimientos', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), async (req, res) => {
  const {
    id_producto,
    id_almacen,
    tipo_movimiento,
    cantidad,
    costo_unitario = 0,
    motivo = 'Movimiento manual',
    referencia_tipo = null,
    referencia_id = null,
  } = req.body || {};

  const qty = Number(cantidad);
  if (!id_producto || !id_almacen || !tipo_movimiento || !(qty > 0)) {
    throw new AppError('msj2: Campos obligatorios inválidos (producto, almacén, tipo y cantidad > 0).', 400);
  }

  let naturaleza;
  if (TIPOS_ENTRADA.has(tipo_movimiento)) naturaleza = 'ENTRADA';
  else if (TIPOS_SALIDA.has(tipo_movimiento)) naturaleza = 'SALIDA';
  else throw new AppError(`Tipo de movimiento no soportado: ${tipo_movimiento}`);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (naturaleza === 'SALIDA') {
      const r = await descontarPEPS({
        conn,
        idProducto: Number(id_producto),
        idAlmacen: Number(id_almacen),
        cantidad: qty,
        idUsuario: req.user.id_usuario,
        tipoMovimiento: tipo_movimiento,
        motivo: String(motivo || '').trim() || 'Movimiento manual',
        referenciaTipo: referencia_tipo,
        referenciaId: referencia_id,
      });
      await conn.commit();
      return res.status(201).json({
        id_movimiento: r.movIds[0],
        movimientos_peps: r.movIds,
        stock_anterior: r.stock_anterior,
        stock_nuevo: r.stock_nuevo,
        costo_promedio: r.costo_promedio,
        mensaje: 'msj1: Movimiento registrado correctamente en Kardex.',
      });
    }

    // Entrada simple sin lote
    const [[prod]] = await conn.query('SELECT id_producto, usa_inventario, precio_costo FROM producto WHERE id_producto = ?', [id_producto]);
    if (!prod) throw new AppError('Producto no encontrado.', 404);
    if (!prod.usa_inventario) throw new AppError('msj7: Este producto no tiene habilitado el control de inventario.', 409);

    const costoMov = Number(costo_unitario) > 0 ? Number(costo_unitario) : Number(prod.precio_costo);
    await conn.query(
      'INSERT IGNORE INTO inventario_stock (id_producto, id_almacen, stock_actual, costo_promedio) VALUES (?, ?, 0, ?)',
      [id_producto, id_almacen, costoMov]
    );
    const [[stock]] = await conn.query(
      'SELECT id_inventario, stock_actual, costo_promedio FROM inventario_stock WHERE id_producto = ? AND id_almacen = ? FOR UPDATE',
      [id_producto, id_almacen]
    );
    const anterior = Number(stock.stock_actual);
    const posterior = Number((anterior + qty).toFixed(3));
    const nuevoProm = posterior > 0 ? (anterior * Number(stock.costo_promedio) + qty * costoMov) / posterior : costoMov;

    await conn.query('UPDATE inventario_stock SET stock_actual = ?, costo_promedio = ? WHERE id_inventario = ?', [
      posterior,
      nuevoProm,
      stock.id_inventario,
    ]);
    const [m] = await conn.query(
      `INSERT INTO movimiento_inventario
        (id_inventario, id_producto, id_almacen, id_usuario, tipo_movimiento, naturaleza,
         cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
       VALUES (?, ?, ?, ?, ?, 'ENTRADA', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        stock.id_inventario, id_producto, id_almacen, req.user.id_usuario, tipo_movimiento,
        qty, anterior, posterior, costoMov, Number((qty * costoMov).toFixed(2)),
        String(motivo || '').trim() || 'Entrada manual', referencia_tipo, referencia_id,
      ]
    );
    await conn.commit();
    res.status(201).json({
      id_movimiento: m.insertId,
      stock_anterior: anterior,
      stock_nuevo: posterior,
      costo_promedio: Number(nuevoProm.toFixed(4)),
      mensaje: 'msj1: Movimiento registrado correctamente en Kardex.',
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

// MI-CU7: Traspasos entre almacenes con soporte PEPS de lotes (exclusivo ADMINISTRADOR)
router.get('/traspasos', requireRole('ADMINISTRADOR'), async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT t.id_traspaso, t.folio, t.observaciones, t.estado, t.fecha_traspaso,
            ao.nombre AS almacen_origen, ad.nombre AS almacen_destino,
            u.nombre_completo AS usuario,
            d.cantidad, p.sku, p.descripcion AS producto, l.numero_lote
     FROM traspaso_almacen t
     JOIN almacen ao ON ao.id_almacen = t.id_almacen_origen
     JOIN almacen ad ON ad.id_almacen = t.id_almacen_destino
     LEFT JOIN int_usuario u ON u.id_usuario = t.id_usuario_admin
     JOIN detalle_traspaso d ON d.id_traspaso = t.id_traspaso
     JOIN producto p ON p.id_producto = d.id_producto
     LEFT JOIN lote_inventario l ON l.id_lote = d.id_lote_origen
     ORDER BY t.fecha_traspaso DESC, t.id_traspaso DESC
     LIMIT 100`
  );
  res.json(rows);
});

router.post('/traspasos', requireRole('ADMINISTRADOR'), async (req, res) => {
  const { id_almacen_origen, id_almacen_destino, id_producto, cantidad, observaciones = '' } = req.body || {};
  const qty = Number(cantidad);
  if (!id_almacen_origen || !id_almacen_destino || !id_producto || !(qty > 0)) {
    throw new AppError('msj2: Campos obligatorios: origen, destino, producto y cantidad > 0.', 400);
  }
  if (Number(id_almacen_origen) === Number(id_almacen_destino)) {
    throw new AppError('msj2: El almacén origen y destino deben ser distintos.', 400);
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[prod]] = await conn.query(
      'SELECT id_producto, descripcion, usa_inventario, maneja_lotes_caducidad, precio_costo FROM producto WHERE id_producto = ? AND activo = 1',
      [id_producto]
    );
    if (!prod) throw new AppError('Producto no encontrado.', 404);
    if (!prod.usa_inventario) throw new AppError('msj7: Este producto no tiene habilitado el control de inventario.', 409);

    const [[orig]] = await conn.query(
      'SELECT id_inventario, stock_actual, costo_promedio FROM inventario_stock WHERE id_producto = ? AND id_almacen = ? FOR UPDATE',
      [id_producto, id_almacen_origen]
    );
    if (!orig) throw new AppError('msj3: Stock insuficiente en el almacén origen.', 409);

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
      [id_almacen_origen, id_almacen_destino, req.user.id_usuario, folio, String(observaciones || '').trim() || null]
    );

    const origAnt = Number(orig.stock_actual);
    const destAnt = Number(dest.stock_actual);
    const costo = Number(orig.costo_promedio) || Number(prod.precio_costo);

    if (prod.maneja_lotes_caducidad) {
      const [allLots] = await conn.query(
        `SELECT id_lote, id_proveedor, numero_lote, fecha_ingreso, fecha_caducidad, cantidad_restante, costo_unitario, estatus
         FROM lote_inventario
         WHERE id_producto = ? AND id_almacen = ? AND cantidad_restante > 0
         ORDER BY fecha_caducidad IS NULL, fecha_caducidad ASC, fecha_ingreso ASC
         FOR UPDATE`,
        [id_producto, id_almacen_origen]
      );
      const today = new Date().toISOString().slice(0, 10);
      const lotesVigentes = allLots.filter((l) => {
        if (['CADUCADO', 'BLOQUEADO', 'AGOTADO'].includes(l.estatus)) return false;
        if (l.fecha_caducidad) {
          const cad = l.fecha_caducidad instanceof Date ? l.fecha_caducidad.toISOString().slice(0, 10) : String(l.fecha_caducidad).slice(0, 10);
          if (cad <= today) return false;
        }
        return true;
      });
      const disp = lotesVigentes.reduce((a, l) => a + Number(l.cantidad_restante), 0);
      if (disp === 0 && allLots.length > 0) {
        throw new AppError('msj6: Operación bloqueada: las existencias en origen corresponden a lotes caducados.', 409);
      }
      if (disp < qty) {
        throw new AppError(`msj3: Stock vigente insuficiente en almacén origen (${disp} disponibles).`, 409);
      }

      let pendiente = qty;
      let curOrig = origAnt;
      let curDest = destAnt;
      for (const l of lotesVigentes) {
        if (pendiente <= 0) break;
        const mover = Number(Math.min(pendiente, Number(l.cantidad_restante)).toFixed(3));
        const rem = Number((Number(l.cantidad_restante) - mover).toFixed(3));
        await conn.query(
          "UPDATE lote_inventario SET cantidad_restante = ?, estatus = IF(? <= 0, 'AGOTADO', estatus) WHERE id_lote = ?",
          [rem, rem, l.id_lote]
        );

        // Crear o sumar mismo lote en almacén destino
        const [[existingDestLot]] = await conn.query(
          'SELECT id_lote, cantidad_restante FROM lote_inventario WHERE id_producto = ? AND id_almacen = ? AND numero_lote = ? FOR UPDATE',
          [id_producto, id_almacen_destino, l.numero_lote]
        );
        let destLotId;
        if (existingDestLot) {
          destLotId = existingDestLot.id_lote;
          await conn.query(
            'UPDATE lote_inventario SET cantidad_restante = cantidad_restante + ?, estatus = ? WHERE id_lote = ?',
            [mover, l.estatus, destLotId]
          );
        } else {
          const [dl] = await conn.query(
            `INSERT INTO lote_inventario
              (id_inventario, id_producto, id_almacen, id_proveedor, numero_lote, fecha_ingreso,
               fecha_caducidad, cantidad_inicial, cantidad_restante, costo_unitario, estatus)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [dest.id_inventario, id_producto, id_almacen_destino, l.id_proveedor, l.numero_lote, l.fecha_ingreso, l.fecha_caducidad, mover, mover, l.costo_unitario, l.estatus]
          );
          destLotId = dl.insertId;
        }

        await conn.query(
          'INSERT INTO detalle_traspaso (id_traspaso, id_producto, id_lote_origen, cantidad) VALUES (?, ?, ?, ?)',
          [tr.insertId, id_producto, l.id_lote, mover]
        );

        const nextOrig = Number((curOrig - mover).toFixed(3));
        const nextDest = Number((curDest + mover).toFixed(3));
        const costoL = Number(l.costo_unitario) || costo;

        await conn.query(
          `INSERT INTO movimiento_inventario
            (id_inventario, id_producto, id_almacen, id_lote, id_usuario, tipo_movimiento, naturaleza,
             cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
           VALUES (?, ?, ?, ?, ?, 'TRASPASO_SALIDA', 'SALIDA', ?, ?, ?, ?, ?, ?, 'TRASPASO', ?)`,
          [orig.id_inventario, id_producto, id_almacen_origen, l.id_lote, req.user.id_usuario, mover, curOrig, nextOrig, costoL, Number((mover * costoL).toFixed(2)), `Traspaso ${folio} (salida ${l.numero_lote})`, tr.insertId]
        );
        await conn.query(
          `INSERT INTO movimiento_inventario
            (id_inventario, id_producto, id_almacen, id_lote, id_usuario, tipo_movimiento, naturaleza,
             cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
           VALUES (?, ?, ?, ?, ?, 'TRASPASO_ENTRADA', 'ENTRADA', ?, ?, ?, ?, ?, ?, 'TRASPASO', ?)`,
          [dest.id_inventario, id_producto, id_almacen_destino, destLotId, req.user.id_usuario, mover, curDest, nextDest, costoL, Number((mover * costoL).toFixed(2)), `Traspaso ${folio} (entrada ${l.numero_lote})`, tr.insertId]
        );

        curOrig = nextOrig;
        curDest = nextDest;
        pendiente = Number((pendiente - mover).toFixed(3));
      }
    } else {
      if (origAnt < qty) {
        throw new AppError(`msj3: Stock insuficiente en almacén origen (${origAnt} disponibles).`, 409);
      }
      await conn.query(
        'INSERT INTO detalle_traspaso (id_traspaso, id_producto, cantidad) VALUES (?, ?, ?)',
        [tr.insertId, id_producto, qty]
      );
      const origNuevo = Number((origAnt - qty).toFixed(3));
      const destNuevo = Number((destAnt + qty).toFixed(3));
      await conn.query(
        `INSERT INTO movimiento_inventario
          (id_inventario, id_producto, id_almacen, id_usuario, tipo_movimiento, naturaleza,
           cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
         VALUES (?, ?, ?, ?, 'TRASPASO_SALIDA', 'SALIDA', ?, ?, ?, ?, ?, ?, 'TRASPASO', ?)`,
        [orig.id_inventario, id_producto, id_almacen_origen, req.user.id_usuario, qty, origAnt, origNuevo, costo, Number((qty * costo).toFixed(2)), `Traspaso ${folio} (salida)`, tr.insertId]
      );
      await conn.query(
        `INSERT INTO movimiento_inventario
          (id_inventario, id_producto, id_almacen, id_usuario, tipo_movimiento, naturaleza,
           cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, referencia_tipo, referencia_id)
         VALUES (?, ?, ?, ?, 'TRASPASO_ENTRADA', 'ENTRADA', ?, ?, ?, ?, ?, ?, 'TRASPASO', ?)`,
        [dest.id_inventario, id_producto, id_almacen_destino, req.user.id_usuario, qty, destAnt, destNuevo, costo, Number((qty * costo).toFixed(2)), `Traspaso ${folio} (entrada)`, tr.insertId]
      );
    }

    const finalOrig = Number((origAnt - qty).toFixed(3));
    const finalDest = Number((destAnt + qty).toFixed(3));
    await conn.query('UPDATE inventario_stock SET stock_actual = ? WHERE id_inventario = ?', [finalOrig, orig.id_inventario]);
    await conn.query('UPDATE inventario_stock SET stock_actual = ?, costo_promedio = ? WHERE id_inventario = ?', [finalDest, costo, dest.id_inventario]);

    await conn.commit();
    res.status(201).json({
      id_traspaso: tr.insertId,
      folio,
      origen_nuevo: finalOrig,
      destino_nuevo: finalDest,
      mensaje: 'msj1: Traspaso completado y registrado con movimiento dual en Kardex.',
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

// MI-CU8 + MI-CU33: Descuento automático de venta con soporte PEPS y desglose de Kits
router.post('/descuento-venta', async (req, res) => {
  const { id_almacen = 1, folio_venta = null, items = [] } = req.body || {};
  if (!Array.isArray(items) || !items.length) {
    throw new AppError('msj2: Debe especificar al menos un producto para descontar.', 400);
  }

  const folioRef = folio_venta || `SIM-${Date.now().toString().slice(-6)}`;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const resultados = [];
    let alertasMinimo = 0;

    for (const item of items) {
      const idProd = Number(item.id_producto);
      const qty = Number(item.cantidad);
      if (!idProd || !(qty > 0)) throw new AppError('msj2: Cantidad o producto inválido en carrito.', 400);

      const [[prod]] = await conn.query(
        'SELECT id_producto, sku, descripcion, modalidad_venta, usa_inventario FROM producto WHERE id_producto = ? AND activo = 1',
        [idProd]
      );
      if (!prod) throw new AppError(`Producto ID ${idProd} no encontrado o inactivo.`, 404);
      if (!prod.usa_inventario) {
        resultados.push({ id_producto: idProd, sku: prod.sku, omitido: true, razon: 'Servicio sin control de inventario' });
        continue;
      }

      if (prod.modalidad_venta === 'KIT') {
        const [comps] = await conn.query(
          'SELECT id_producto_componente, cantidad_componente FROM producto_kit_componente WHERE id_producto_padre = ?',
          [idProd]
        );
        if (!comps.length) throw new AppError(`El kit ${prod.sku} no tiene componentes definidos.`, 409);

        for (const c of comps) {
          const cantComp = Number((qty * Number(c.cantidad_componente)).toFixed(3));
          const r = await descontarPEPS({
            conn,
            idProducto: Number(c.id_producto_componente),
            idAlmacen: Number(id_almacen),
            cantidad: cantComp,
            idUsuario: req.user.id_usuario,
            tipoMovimiento: 'SALIDA_VENTA',
            motivo: `Venta ${folioRef} (componente kit ${prod.sku})`,
            referenciaTipo: 'VENTA_KIT',
            referenciaId: null,
            esSalidaKit: 1,
          });
          if (r.alerta_minimo) alertasMinimo++;
          resultados.push({ id_producto: Number(c.id_producto_componente), es_componente_kit: true, kit: prod.sku, ...r });
        }
      } else {
        const r = await descontarPEPS({
          conn,
          idProducto: idProd,
          idAlmacen: Number(id_almacen),
          cantidad: qty,
          idUsuario: req.user.id_usuario,
          tipoMovimiento: 'SALIDA_VENTA',
          motivo: `Venta ${folioRef}`,
          referenciaTipo: 'VENTA',
          referenciaId: null,
          esSalidaKit: 0,
        });
        if (r.alerta_minimo) alertasMinimo++;
        resultados.push({ id_producto: idProd, sku: prod.sku, ...r });
      }
    }

    await conn.commit();
    res.status(201).json({
      ok: true,
      folio_venta: folioRef,
      resultados,
      alertas_minimo: alertasMinimo,
      mensaje: alertasMinimo > 0
        ? `Descuento PEPS aplicado (${folioRef}). msj4: ${alertasMinimo} producto(s) alcanzaron su stock mínimo.`
        : `Descuento PEPS aplicado correctamente (${folioRef}).`,
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
});

// MI-CU9: Monitor de alertas
router.get('/alertas', async (req, res) => {
  await sincronizarAlertasYCaducidades();
  const params = [];
  const clauses = [];
  if (req.query.tipo && req.query.tipo !== 'TODAS') {
    clauses.push('al.tipo_alerta = ?');
    params.push(String(req.query.tipo));
  }
  if (req.query.id_almacen) {
    clauses.push('s.id_almacen = ?');
    params.push(Number(req.query.id_almacen));
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';

  const [rows] = await pool.query(
    `SELECT al.id_alerta, al.tipo_alerta, al.mensaje, al.atendida, al.fecha_generacion, al.fecha_atencion,
            p.sku, p.descripcion AS producto, a.id_almacen, a.nombre AS almacen,
            l.numero_lote, l.fecha_caducidad
     FROM alerta_inventario al
     JOIN inventario_stock s ON s.id_inventario = al.id_inventario
     JOIN producto p ON p.id_producto = s.id_producto
     JOIN almacen a ON a.id_almacen = s.id_almacen
     LEFT JOIN lote_inventario l ON l.id_lote = al.id_lote
     ${where}
     ORDER BY al.atendida ASC, al.fecha_generacion DESC
     LIMIT 150`,
    params
  );
  res.json(rows);
});

router.post('/alertas/sincronizar', async (_req, res) => {
  await sincronizarAlertasYCaducidades();
  res.json({ ok: true, mensaje: 'Alertas y caducidades sincronizadas.' });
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
