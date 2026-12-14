import { Router } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { requireAuth } from '../../middleware/auth.js';

const router = Router();
router.use(requireAuth);

/**
 * Catálogo de referencia SOLO LECTURA para selectores y consultas del Módulo de Inventario.
 * (El Módulo de Producto no se programa en este proyecto; estas rutas únicamente exponen
 *  los artículos ya existentes en BD con cálculo de stock vigente F1 y stock armable F2).
 */
async function enriquecerStockDisponible(rows, rol) {
  const [stockRows] = await pool.query(
    `SELECT id_producto,
            COALESCE(SUM(stock_actual), 0) AS stock_actual,
            COALESCE(SUM(stock_minimo), 0) AS stock_minimo,
            COALESCE(SUM(stock_maximo), 0) AS stock_maximo
     FROM inventario_stock
     GROUP BY id_producto`
  );
  const stockMap = new Map(stockRows.map((r) => [Number(r.id_producto), r]));

  const [lotesVigentes] = await pool.query(
    `SELECT id_producto, COALESCE(SUM(cantidad_restante), 0) AS stock_vigente
     FROM lote_inventario
     WHERE estatus IN ('VIGENTE','POR_VENCER')
       AND (fecha_caducidad IS NULL OR fecha_caducidad > CURDATE())
     GROUP BY id_producto`
  );
  const lotesMap = new Map(lotesVigentes.map((r) => [Number(r.id_producto), Number(r.stock_vigente)]));

  const [kits] = await pool.query('SELECT id_producto_padre, id_producto_componente, cantidad_componente FROM producto_kit_componente');
  const kitsMap = new Map();
  for (const k of kits) {
    const p = Number(k.id_producto_padre);
    if (!kitsMap.has(p)) kitsMap.set(p, []);
    kitsMap.get(p).push(k);
  }

  const [flags] = await pool.query('SELECT id_producto, usa_inventario, maneja_lotes_caducidad FROM producto');
  const flagMap = new Map(flags.map((f) => [Number(f.id_producto), f]));

  const disp = (prodId, usaInv, manejaLotes) => {
    if (!usaInv) return null;
    if (manejaLotes) return Number(lotesMap.get(prodId) ?? 0);
    return Number(stockMap.get(prodId)?.stock_actual ?? 0);
  };

  return rows.map((p) => {
    const idP = Number(p.id_producto);
    const agg = stockMap.get(idP);
    let stockTotal = disp(idP, Boolean(p.usa_inventario), Boolean(p.maneja_lotes_caducidad));
    let stockArmableKit = null;

    if (p.modalidad_venta === 'KIT') {
      const comps = kitsMap.get(idP) || [];
      stockArmableKit = comps.length
        ? comps.reduce((minAcc, c) => {
            const cf = flagMap.get(Number(c.id_producto_componente));
            const s = cf ? disp(Number(c.id_producto_componente), Boolean(cf.usa_inventario), Boolean(cf.maneja_lotes_caducidad)) ?? 0 : 0;
            return Math.min(minAcc, Math.floor(s / Number(c.cantidad_componente)));
          }, Infinity)
        : 0;
      if (!Number.isFinite(stockArmableKit)) stockArmableKit = 0;
      stockTotal = stockArmableKit;
    }

    const out = {
      ...p,
      stock_total: stockTotal,
      stock_armable_kit: stockArmableKit,
      stock_minimo: agg ? Number(agg.stock_minimo) : 0,
      stock_maximo: agg ? Number(agg.stock_maximo) : 0,
    };
    if (rol === 'EMPLEADO') {
      delete out.precio_costo;
    }
    return out;
  });
}

router.get('/catalogos', async (_req, res) => {
  const [[departamentos], [unidades], [proveedores]] = await Promise.all([
    pool.query('SELECT id_departamento, codigo, nombre, activo FROM departamento ORDER BY es_predeterminado DESC, nombre'),
    pool.query('SELECT id_unidad, clave_sat, codigo, nombre, permite_decimales FROM unidad_medida ORDER BY id_unidad'),
    pool.query('SELECT id_proveedor, codigo, nombre_comercial, activo FROM proveedor ORDER BY nombre_comercial'),
  ]);
  res.json({ departamentos, unidades, proveedores });
});

router.get('/productos', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const params = [];
  const clauses = ['p.activo = 1'];
  if (q) {
    const like = q.includes('%') ? q : `%${q}%`;
    clauses.push('(p.descripcion LIKE ? OR p.sku LIKE ? OR cb.codigo LIKE ?)');
    params.push(like, like, like);
  }
  const where = `WHERE ${clauses.join(' AND ')}`;

  const [rows] = await pool.query(
    `SELECT p.id_producto, p.sku, p.descripcion, p.modalidad_venta,
            p.precio_costo, p.precio_venta,
            p.usa_inventario, p.maneja_lotes_caducidad,
            p.id_departamento, d.nombre AS departamento,
            uv.codigo AS unidad_venta,
            MAX(CASE WHEN cb.es_principal = 1 THEN cb.codigo END) AS codigo_barras_principal
     FROM producto p
     JOIN departamento d ON d.id_departamento = p.id_departamento
     JOIN unidad_medida uv ON uv.id_unidad = p.id_unidad_venta
     LEFT JOIN codigo_barras_producto cb ON cb.id_producto = p.id_producto AND cb.activo = 1
     ${where}
     GROUP BY p.id_producto, p.sku, p.descripcion, p.modalidad_venta,
              p.precio_costo, p.precio_venta, p.usa_inventario, p.maneja_lotes_caducidad,
              p.id_departamento, d.nombre, uv.codigo
     ORDER BY p.descripcion`,
    params
  );

  res.json(await enriquecerStockDisponible(rows, req.user.rol));
});

router.get('/productos/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError('ID de producto inválido.');
  const [rows] = await pool.query(
    `SELECT p.id_producto, p.sku, p.descripcion, p.modalidad_venta,
            p.precio_costo, p.precio_venta, p.usa_inventario, p.maneja_lotes_caducidad,
            d.nombre AS departamento, uv.codigo AS unidad_venta
     FROM producto p
     JOIN departamento d ON d.id_departamento = p.id_departamento
     JOIN unidad_medida uv ON uv.id_unidad = p.id_unidad_venta
     WHERE p.id_producto = ?`,
    [id]
  );
  if (!rows.length) throw new AppError('Producto no encontrado.', 404);

  const [[stockAlm], [componentes]] = await Promise.all([
    pool.query(
      `SELECT s.id_almacen, a.nombre AS almacen, s.stock_actual, s.stock_minimo, s.stock_maximo, s.costo_promedio
       FROM inventario_stock s JOIN almacen a ON a.id_almacen = s.id_almacen WHERE s.id_producto = ?`,
      [id]
    ),
    pool.query(
      `SELECT k.id_producto_componente, k.cantidad_componente, p.sku, p.descripcion
       FROM producto_kit_componente k
       JOIN producto p ON p.id_producto = k.id_producto_componente
       WHERE k.id_producto_padre = ?`,
      [id]
    ),
  ]);

  const prod = { ...rows[0] };
  let stockOut = stockAlm;
  if (req.user.rol === 'EMPLEADO') {
    delete prod.precio_costo;
    stockOut = stockAlm.map(({ costo_promedio, ...rest }) => rest);
  }

  res.json({
    ...prod,
    stock_por_almacen: stockOut,
    componentes_kit: componentes,
  });
});

export default router;
