import { pool } from '../../config/db.js';
import { AppError } from '../../middleware/errorHandler.js';
import { verificarPinAdmin } from '../../middleware/auth.js';
import { msj } from '../../utils/mensajes.js';
import { enviarArchivoTabla } from '../../utils/excel.js';
import {
  calcularPorcentajeGanancia,
  calcularPrecioRedondeado,
  calcularStockArmableKit,
  generarEan13ConDigito,
  normalizarReglaRedondeo,
  redondear2,
  redondear3,
  registrarHistorialTarifa,
  validarMargenMinimo,
} from '../../services/ServicioPrecio.js';
import { consultarCatalogoExterno } from '../../services/ServicioCatalogoExterno.js';
import {
  confirmarImportacionExcel,
  generarPlantillaImportacionBuffer,
  prevalidarArchivoExcel,
} from '../../services/ServicioImportacionExcel.js';
import {
  generarEtiquetasPdfBuffer,
  generarListaPreciosPdfBuffer,
} from '../../services/ServicioEtiquetasPDF.js';
import { generarCorteAnualCifrado } from '../../services/ServicioAuditoria.js';

async function enriquecerProductos(rows, rol) {
  if (!rows.length) return [];

  const [[stockRows], [lotesVigentes], [kits], [flags], [codigos], [escalas]] = await Promise.all([
    pool.query(
      `SELECT id_producto,
              COALESCE(SUM(stock_actual), 0) AS stock_actual,
              COALESCE(SUM(stock_minimo), 0) AS stock_minimo,
              COALESCE(SUM(stock_maximo), 0) AS stock_maximo
       FROM inventario_stock
       GROUP BY id_producto`
    ),
    pool.query(
      `SELECT id_producto, COALESCE(SUM(cantidad_restante), 0) AS stock_vigente
       FROM lote_inventario
       WHERE estatus IN ('VIGENTE','POR_VENCER')
         AND (fecha_caducidad IS NULL OR fecha_caducidad > CURDATE())
       GROUP BY id_producto`
    ),
    pool.query('SELECT id_producto_padre, id_producto_componente, cantidad_componente FROM producto_kit_componente'),
    pool.query('SELECT id_producto, usa_inventario, maneja_lotes_caducidad FROM producto'),
    pool.query(
      'SELECT id_producto, codigo, tipo, factor_conversion, es_principal FROM codigo_barras_producto WHERE activo = 1 ORDER BY es_principal DESC, id_codigo_barras ASC'
    ),
    pool.query(
      'SELECT id_producto, nivel, cantidad_minima, cantidad_maxima, precio_unitario FROM producto_escala_mayoreo WHERE activa = 1 ORDER BY nivel ASC'
    ),
  ]);

  const stockMap = new Map(stockRows.map((r) => [Number(r.id_producto), r]));
  const lotesMap = new Map(lotesVigentes.map((r) => [Number(r.id_producto), Number(r.stock_vigente)]));
  const flagMap = new Map(flags.map((f) => [Number(f.id_producto), f]));

  const kitsMap = new Map();
  for (const k of kits) {
    const padre = Number(k.id_producto_padre);
    if (!kitsMap.has(padre)) kitsMap.set(padre, []);
    kitsMap.get(padre).push(k);
  }

  const codigosMap = new Map();
  for (const c of codigos) {
    const idP = Number(c.id_producto);
    if (!codigosMap.has(idP)) codigosMap.set(idP, []);
    codigosMap.get(idP).push(c);
  }

  const escalasMap = new Map();
  for (const e of escalas) {
    const idP = Number(e.id_producto);
    if (!escalasMap.has(idP)) escalasMap.set(idP, []);
    escalasMap.get(idP).push(e);
  }

  const stockDisp = (prodId, usaInv, manejaLotes) => {
    if (!usaInv) return null;
    if (manejaLotes) return Number(lotesMap.get(prodId) ?? 0);
    return Number(stockMap.get(prodId)?.stock_actual ?? 0);
  };

  const stockPorProd = new Map();
  for (const f of flags) {
    const idP = Number(f.id_producto);
    stockPorProd.set(idP, stockDisp(idP, Boolean(f.usa_inventario), Boolean(f.maneja_lotes_caducidad)) ?? 0);
  }

  return rows.map((p) => {
    const idP = Number(p.id_producto);
    const agg = stockMap.get(idP);
    let stockTotal = stockDisp(idP, Boolean(p.usa_inventario), Boolean(p.maneja_lotes_caducidad));
    let stockArmableKit = null;

    if (p.modalidad_venta === 'KIT') {
      stockArmableKit = calcularStockArmableKit(kitsMap.get(idP) || [], stockPorProd);
      stockTotal = stockArmableKit;
    }

    const cods = codigosMap.get(idP) || [];
    const escs = escalasMap.get(idP) || [];
    const mayoreoResumen = escs.length
      ? escs.map((e) => `${Number(e.cantidad_minima)}+ → $${Number(e.precio_unitario).toFixed(2)}`).join(' · ')
      : Number(p.precio_mayoreo) > 0
      ? `$${Number(p.precio_mayoreo).toFixed(2)}`
      : '—';

    const out = {
      ...p,
      stock_total: stockTotal,
      stock_armable_kit: stockArmableKit,
      stock_minimo: agg ? Number(agg.stock_minimo) : 0,
      stock_maximo: agg ? Number(agg.stock_maximo) : 0,
      codigos_barras: cods,
      codigos_alternos: cods.filter((c) => !c.es_principal),
      escalas_mayoreo: escs,
      mayoreo_resumen: mayoreoResumen,
    };

    if (rol === 'EMPLEADO') {
      delete out.precio_costo;
      delete out.porcentaje_ganancia;
    }

    return out;
  });
}

function buildCatalogoFilters(query) {
  const q = String(query.q || '').trim();
  const idDepto = query.id_departamento ? Number(query.id_departamento) : null;
  const idProv = query.id_proveedor ? Number(query.id_proveedor) : null;
  const estado = String(query.estado || 'ACTIVOS').toUpperCase();

  const clauses = [];
  const params = [];

  if (estado === 'ACTIVOS') clauses.push('p.activo = 1');
  else if (estado === 'INACTIVOS') clauses.push('p.activo = 0');

  if (idDepto) {
    clauses.push('p.id_departamento = ?');
    params.push(idDepto);
  }
  if (idProv) {
    clauses.push('p.id_proveedor_principal = ?');
    params.push(idProv);
  }
  if (q) {
    const like = q.includes('%') ? q : `%${q}%`;
    clauses.push('(p.descripcion LIKE ? OR p.sku LIKE ? OR cb.codigo LIKE ?)');
    params.push(like, like, like);
  }

  return {
    where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    params,
  };
}

async function consultarCatalogoRows(filters) {
  const { where, params } = buildCatalogoFilters(filters);
  const [rows] = await pool.query(
    `SELECT p.id_producto, p.id_departamento, p.id_unidad_venta, p.id_proveedor_principal, p.id_impuesto,
            p.sku, p.descripcion, p.nombre_corto_ticket, p.modalidad_venta,
            p.precio_costo, p.porcentaje_ganancia, p.regla_redondeo, p.precio_venta, p.precio_mayoreo,
            p.usa_inventario, p.maneja_lotes_caducidad, p.dias_alerta_caducidad,
            p.disponible_venta, p.requiere_mayoria_edad, p.activo,
            d.nombre AS departamento,
            uv.codigo AS unidad_venta,
            imp.codigo AS impuesto_codigo, imp.nombre AS impuesto_nombre,
            prv.nombre_comercial AS proveedor,
            COALESCE(
              MAX(CASE WHEN cb.es_principal = 1 THEN cb.codigo END),
              MAX(cb.codigo)
            ) AS codigo_barras_principal
     FROM producto p
     JOIN departamento d ON d.id_departamento = p.id_departamento
     JOIN unidad_medida uv ON uv.id_unidad = p.id_unidad_venta
     JOIN impuesto imp ON imp.id_impuesto = p.id_impuesto
     LEFT JOIN proveedor prv ON prv.id_proveedor = p.id_proveedor_principal
     LEFT JOIN codigo_barras_producto cb ON cb.id_producto = p.id_producto AND cb.activo = 1
     ${where}
     GROUP BY p.id_producto, p.id_departamento, p.id_unidad_venta, p.id_proveedor_principal, p.id_impuesto,
              p.sku, p.descripcion, p.nombre_corto_ticket, p.modalidad_venta,
              p.precio_costo, p.porcentaje_ganancia, p.regla_redondeo, p.precio_venta, p.precio_mayoreo,
              p.usa_inventario, p.maneja_lotes_caducidad, p.dias_alerta_caducidad,
              p.disponible_venta, p.requiere_mayoria_edad, p.activo,
              d.nombre, uv.codigo, imp.codigo, imp.nombre, prv.nombre_comercial
     ORDER BY p.descripcion ASC`,
    params
  );
  return rows;
}

export async function obtenerCatalogos(_req, res) {
  const [[departamentos], [unidades], [impuestos], [proveedores], [almacenes], [cajas]] = await Promise.all([
    pool.query('SELECT id_departamento, codigo, nombre, margen_utilidad_sugerido, es_predeterminado, activo FROM departamento ORDER BY es_predeterminado DESC, nombre ASC'),
    pool.query('SELECT id_unidad, clave_sat, codigo, nombre, permite_decimales FROM unidad_medida ORDER BY id_unidad ASC'),
    pool.query('SELECT id_impuesto, codigo, nombre, clave_sat, tipo, tasa_o_cuota FROM impuesto WHERE activo = 1 ORDER BY id_impuesto ASC'),
    pool.query('SELECT id_proveedor, codigo, nombre_comercial, dias_credito, acepta_cambios_danados, activo FROM proveedor WHERE activo = 1 ORDER BY nombre_comercial ASC'),
    pool.query('SELECT id_almacen, codigo, nombre, permite_venta_pos FROM almacen WHERE activo = 1 ORDER BY permite_venta_pos DESC, id_almacen ASC'),
    pool.query('SELECT DISTINCT caja_numero FROM int_caja_turno ORDER BY caja_numero ASC'),
  ]);
  res.json({
    departamentos,
    unidades,
    impuestos,
    proveedores,
    almacenes,
    cajas: cajas.map((c) => c.caja_numero),
  });
}

export async function listarProductos(req, res) {
  const rows = await consultarCatalogoRows(req.query);
  const enriquecidos = await enriquecerProductos(rows, req.user.rol);

  const paginado = String(req.query.paginado || '') === '1' || req.query.page !== undefined;
  if (!paginado) {
    return res.json(enriquecidos);
  }

  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.max(1, Math.min(200, Number(req.query.limit || 25)));
  const total = enriquecidos.length;
  const start = (page - 1) * limit;
  const items = enriquecidos.slice(start, start + limit);

  res.json({
    items,
    total,
    page,
    limit,
    total_paginas: Math.max(1, Math.ceil(total / limit)),
    mensaje: total === 0 ? msj('msj9') : '',
  });
}

export async function buscarSimilares(req, res) {
  const desc = String(req.query.q || '').trim();
  const excludeId = Number(req.query.exclude_id || 0);
  if (desc.length < 3) {
    return res.json({ similares: [], mensaje: '' });
  }
  const tokens = desc
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3)
    .slice(0, 3);
  if (!tokens.length) {
    return res.json({ similares: [], mensaje: '' });
  }

  const orClauses = tokens.map(() => 'descripcion LIKE ?').join(' AND ');
  const params = [...tokens.map((t) => `%${t}%`), excludeId];

  const [rows] = await pool.query(
    `SELECT id_producto, sku, descripcion, precio_venta
     FROM producto
     WHERE (${orClauses}) AND id_producto <> ? AND activo = 1
     LIMIT 5`,
    params
  );

  res.json({
    similares: rows,
    mensaje: rows.length ? msj('msj16') : '',
  });
}

export async function generarCodigoInterno290(_req, res) {
  for (let i = 0; i < 15; i += 1) {
    const seq = String(Math.floor(100000000 + Math.random() * 899999999));
    const code = generarEan13ConDigito(`290${seq}`);
    const [[dupCb]] = await pool.query('SELECT 1 FROM codigo_barras_producto WHERE codigo = ? LIMIT 1', [code]);
    const [[dupSku]] = await pool.query('SELECT 1 FROM producto WHERE sku = ? LIMIT 1', [code]);
    if (!dupCb && !dupSku) {
      return res.json({ codigo: code, tipo: 'INTERNO_290' });
    }
  }
  throw new AppError(msj('msj13'), 409);
}

export async function lookupCatalogoExterno(req, res) {
  const data = await consultarCatalogoExterno(req.params.codigo);
  res.json(data);
}

export async function obtenerProductoDetalle(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError(msj('msj2', 'ID inválido'), 400);

  const [rows] = await pool.query(
    `SELECT p.*, d.nombre AS departamento, uv.codigo AS unidad_venta,
            imp.codigo AS impuesto_codigo, prv.nombre_comercial AS proveedor,
            COALESCE(MAX(CASE WHEN cb.es_principal = 1 THEN cb.codigo END), p.sku) AS codigo_barras_principal
     FROM producto p
     JOIN departamento d ON d.id_departamento = p.id_departamento
     JOIN unidad_medida uv ON uv.id_unidad = p.id_unidad_venta
     JOIN impuesto imp ON imp.id_impuesto = p.id_impuesto
     LEFT JOIN proveedor prv ON prv.id_proveedor = p.id_proveedor_principal
     LEFT JOIN codigo_barras_producto cb ON cb.id_producto = p.id_producto AND cb.activo = 1
     WHERE p.id_producto = ?
     GROUP BY p.id_producto`,
    [id]
  );
  if (!rows.length) throw new AppError(msj('msj9'), 404);

  const [[stockAlm], [componentes], [codigos], [escalas], [promos], [hist]] = await Promise.all([
    pool.query(
      `SELECT s.id_almacen, a.nombre AS almacen, s.stock_actual, s.stock_minimo, s.stock_maximo, s.costo_promedio
       FROM inventario_stock s JOIN almacen a ON a.id_almacen = s.id_almacen
       WHERE s.id_producto = ?`,
      [id]
    ),
    pool.query(
      `SELECT k.id_producto_componente, k.cantidad_componente, p.sku, p.descripcion
       FROM producto_kit_componente k
       JOIN producto p ON p.id_producto = k.id_producto_componente
       WHERE k.id_producto_padre = ?`,
      [id]
    ),
    pool.query(
      'SELECT id_codigo_barras, codigo, tipo, factor_conversion, es_principal FROM codigo_barras_producto WHERE id_producto = ? AND activo = 1 ORDER BY es_principal DESC, id_codigo_barras ASC',
      [id]
    ),
    pool.query(
      'SELECT id_escala, nivel, cantidad_minima, cantidad_maxima, precio_unitario FROM producto_escala_mayoreo WHERE id_producto = ? AND activa = 1 ORDER BY nivel ASC',
      [id]
    ),
    pool.query(
      'SELECT id_promocion, nombre_promocion, cantidad_desde, cantidad_hasta, precio_promocional, fecha_inicio, fecha_fin FROM promocion_producto WHERE id_producto = ? AND activa = 1 ORDER BY id_promocion DESC',
      [id]
    ),
    pool.query(
      `SELECT h.*, u.nombre_completo AS usuario_nombre
       FROM historial_precio_costo h
       LEFT JOIN int_usuario u ON u.id_usuario = h.id_usuario
       WHERE h.id_producto = ?
       ORDER BY h.fecha_cambio DESC, h.id_historial_precio DESC
       LIMIT 30`,
      [id]
    ),
  ]);

  const prod = { ...rows[0] };
  let stockOut = stockAlm;
  if (req.user.rol === 'EMPLEADO') {
    delete prod.precio_costo;
    delete prod.porcentaje_ganancia;
    stockOut = stockAlm.map(({ costo_promedio, ...rest }) => rest);
  }

  res.json({
    ...prod,
    stock_por_almacen: stockOut,
    componentes_kit: componentes,
    codigos_barras: codigos,
    escalas_mayoreo: escalas,
    promociones: promos,
    historial_tarifas: req.user.rol === 'EMPLEADO' ? [] : hist,
  });
}

function parseEscalasBody(escalasRaw = []) {
  if (!Array.isArray(escalasRaw)) return [];
  const limpias = [];
  let nivel = 1;
  for (const e of escalasRaw) {
    if (!e || (e.cantidad_minima === '' && e.precio_unitario === '')) continue;
    const min = redondear3(e.cantidad_minima);
    const max = e.cantidad_maxima !== null && e.cantidad_maxima !== undefined && e.cantidad_maxima !== '' ? redondear3(e.cantidad_maxima) : null;
    const precio = redondear2(e.precio_unitario);
    if (!(min > 0) || (max !== null && max < min) || !(precio >= 0)) {
      throw new AppError(msj('msj2', 'Escala de mayoreo inválida'), 400);
    }
    limpias.push({ nivel, cantidad_minima: min, cantidad_maxima: max, precio_unitario: precio });
    nivel += 1;
    if (limpias.length > 3) {
      throw new AppError(msj('msj2', 'Máximo 3 escalas de mayoreo'), 400);
    }
  }
  return limpias;
}

function parseCodigosAlternos(alternosRaw = [], codigoPrincipal) {
  if (!Array.isArray(alternosRaw)) return [];
  const vistos = new Set([codigoPrincipal]);
  const out = [];
  for (const alt of alternosRaw) {
    const code = String(alt?.codigo || '').trim();
    if (!code) continue;
    if (vistos.has(code)) {
      throw new AppError(msj('msj13', `código repetido: ${code}`), 409);
    }
    const factor = redondear3(alt.factor_conversion ?? 1);
    if (!(factor > 0)) {
      throw new AppError(msj('msj2', 'Factor de conversión debe ser mayor a 0'), 400);
    }
    vistos.add(code);
    out.push({
      codigo: code,
      tipo: code.startsWith('290') ? 'INTERNO_290' : alt.tipo || 'CODE128',
      factor_conversion: factor,
    });
  }
  return out;
}

async function verificarUnicidadCodigos(conn, codigosList, sku, excludeProdId = 0) {
  for (const cod of codigosList) {
    const [dupCb] = await conn.query(
      `SELECT cb.id_producto
       FROM codigo_barras_producto cb
       JOIN producto p ON p.id_producto = cb.id_producto
       WHERE cb.codigo = ? AND cb.id_producto <> ? AND p.activo = 1
       LIMIT 1`,
      [cod, excludeProdId]
    );
    if (dupCb.length) {
      throw new AppError(msj('msj13'), 409);
    }
  }

  const [dupSku] = await conn.query(
    'SELECT id_producto FROM producto WHERE sku = ? AND id_producto <> ? AND activo = 1 LIMIT 1',
    [sku, excludeProdId]
  );
  if (dupSku.length) {
    throw new AppError(msj('msj13'), 409);
  }
}

export async function crearProducto(req, res) {
  const b = req.body || {};
  const codigoPrincipal = String(b.codigo_barras_principal || b.sku || '').trim();
  const sku = String(b.sku || codigoPrincipal).trim();
  const descripcion = String(b.descripcion || '').trim();
  const idDepto = Number(b.id_departamento);
  const idUnidad = Number(b.id_unidad_venta || 1);
  const idProveedor = b.id_proveedor_principal ? Number(b.id_proveedor_principal) : null;
  const idImpuesto = Number(b.id_impuesto || 1);
  const modalidad = ['UNIDAD', 'GRANEL', 'KIT', 'SERVICIO'].includes(String(b.modalidad_venta || 'UNIDAD').toUpperCase())
    ? String(b.modalidad_venta || 'UNIDAD').toUpperCase()
    : 'UNIDAD';

  const costo = redondear2(b.precio_costo);
  const gan = Number.isFinite(Number(b.porcentaje_ganancia)) ? redondear2(b.porcentaje_ganancia) : 20;
  const regla = normalizarReglaRedondeo(b.regla_redondeo);
  const precioVenta =
    b.precio_venta !== undefined && b.precio_venta !== '' && Number.isFinite(Number(b.precio_venta))
      ? redondear2(b.precio_venta)
      : calcularPrecioRedondeado(costo, gan, regla);

  if (!codigoPrincipal || !descripcion || !(costo >= 0) || !(precioVenta >= 0)) {
    throw new AppError(msj('msj2'), 400);
  }
  if (!Number.isInteger(idDepto) || idDepto <= 0) {
    throw new AppError(msj('msj14'), 400);
  }

  const escalas = parseEscalasBody(b.escalas_mayoreo);
  const alternos = parseCodigosAlternos(b.codigos_alternos, codigoPrincipal);
  const componentes = modalidad === 'KIT' && Array.isArray(b.componentes_kit) ? b.componentes_kit : [];
  if (modalidad === 'KIT' && !componentes.length) {
    throw new AppError(msj('msj2', 'Un kit debe incluir al menos un componente'), 400);
  }

  const margenCheck = validarMargenMinimo({ precioCosto: costo, precioVenta, escalas });
  let idAutoriza = null;
  if (!margenCheck.ok) {
    idAutoriza = await verificarPinAdmin(b.pin_admin);
    if (!idAutoriza) {
      throw new AppError(msj('msj15'), 403, 'PIN_REQUERIDO');
    }
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[deptoRow]] = await conn.query('SELECT id_departamento FROM departamento WHERE id_departamento = ? AND activo = 1', [idDepto]);
    if (!deptoRow) {
      throw new AppError(msj('msj14'), 400);
    }

    await verificarUnicidadCodigos(conn, [codigoPrincipal, ...alternos.map((a) => a.codigo)], sku, 0);

    const usaInventario = modalidad === 'SERVICIO' ? 0 : b.usa_inventario === undefined ? 1 : b.usa_inventario ? 1 : 0;
    const manejaLotes = usaInventario && b.maneja_lotes_caducidad ? 1 : 0;
    const diasAlerta = Math.max(0, Number(b.dias_alerta_caducidad ?? 30));
    const disponibleVenta = b.disponible_venta === undefined ? 1 : b.disponible_venta ? 1 : 0;
    const reqMayoria = b.requiere_mayoria_edad ? 1 : 0;
    const precioMayoreoBase = escalas[0]?.precio_unitario ?? redondear2(b.precio_mayoreo || 0);

    const [ins] = await conn.query(
      `INSERT INTO producto (
        id_departamento, id_unidad_venta, id_proveedor_principal, id_impuesto,
        sku, descripcion, nombre_corto_ticket, modalidad_venta,
        precio_costo, porcentaje_ganancia, regla_redondeo, precio_venta, precio_mayoreo,
        usa_inventario, maneja_lotes_caducidad, dias_alerta_caducidad,
        disponible_venta, requiere_mayoria_edad, activo
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        idDepto,
        idUnidad,
        idProveedor,
        idImpuesto,
        sku,
        descripcion,
        String(b.nombre_corto_ticket || descripcion).slice(0, 40),
        modalidad,
        costo,
        gan,
        regla,
        precioVenta,
        precioMayoreoBase,
        usaInventario,
        manejaLotes,
        diasAlerta,
        disponibleVenta,
        reqMayoria,
      ]
    );
    const idProducto = Number(ins.insertId);

    const tipoPrincipal = codigoPrincipal.startsWith('290') ? 'INTERNO_290' : b.tipo_codigo || 'EAN13';
    await conn.query(
      `INSERT INTO codigo_barras_producto (id_producto, codigo, tipo, factor_conversion, es_principal, activo)
       VALUES (?, ?, ?, 1.000, 1, 1)`,
      [idProducto, codigoPrincipal, tipoPrincipal]
    );

    for (const alt of alternos) {
      await conn.query(
        `INSERT INTO codigo_barras_producto (id_producto, codigo, tipo, factor_conversion, es_principal, activo)
         VALUES (?, ?, ?, ?, 0, 1)`,
        [idProducto, alt.codigo, alt.tipo, alt.factor_conversion]
      );
    }

    for (const esc of escalas) {
      await conn.query(
        `INSERT INTO producto_escala_mayoreo (id_producto, nivel, cantidad_minima, cantidad_maxima, precio_unitario, activa)
         VALUES (?, ?, ?, ?, ?, 1)`,
        [idProducto, esc.nivel, esc.cantidad_minima, esc.cantidad_maxima, esc.precio_unitario]
      );
    }

    for (const comp of componentes) {
      const idComp = Number(comp.id_producto_componente);
      const cantComp = redondear3(comp.cantidad_componente);
      if (!Number.isInteger(idComp) || idComp === idProducto || !(cantComp > 0)) {
        throw new AppError(msj('msj2', 'Componente de kit inválido'), 400);
      }
      await conn.query(
        `INSERT INTO producto_kit_componente (id_producto_padre, id_producto_componente, cantidad_componente)
         VALUES (?, ?, ?)`,
        [idProducto, idComp, cantComp]
      );
    }

    await registrarHistorialTarifa(conn, {
      idProducto,
      idUsuario: req.user.id_usuario,
      idUsuarioAutoriza: idAutoriza,
      origenCambio: 'ALTA',
      costoAnterior: 0,
      costoNuevo: costo,
      precioAnterior: 0,
      precioNuevo: precioVenta,
      motivo: 'Alta inicial de producto',
    });

    if (usaInventario) {
      const idAlmacen = Number(b.id_almacen || 1);
      const stockInicial = Math.max(0, redondear3(b.stock_inicial || 0));
      const stockMinimo = Math.max(0, redondear3(b.stock_minimo || 0));
      const stockMaximo = Math.max(0, redondear3(b.stock_maximo || 0));
      if (stockMaximo > 0 && stockMaximo < stockMinimo) {
        throw new AppError(msj('msj2', 'Stock máximo menor al mínimo'), 400);
      }
      await conn.query(
        `INSERT INTO inventario_stock (id_producto, id_almacen, stock_actual, stock_minimo, stock_maximo, costo_promedio)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           stock_minimo = VALUES(stock_minimo),
           stock_maximo = VALUES(stock_maximo)`,
        [idProducto, idAlmacen, stockInicial, stockMinimo, stockMaximo, costo]
      );
    }

    await conn.commit();
    res.status(201).json({
      id_producto: idProducto,
      sku,
      codigo_barras_principal: codigoPrincipal,
      mensaje: msj('msj11'),
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function actualizarProducto(req, res) {
  const id = Number(req.params.id);
  const b = req.body || {};
  if (!Number.isInteger(id)) throw new AppError(msj('msj2'), 400);

  const motivo = String(b.motivo || '').trim();
  if (!motivo) {
    throw new AppError(msj('msj2', 'Captura el motivo obligatorio de modificación'), 400);
  }

  const codigoPrincipal = String(b.codigo_barras_principal || b.sku || '').trim();
  const sku = String(b.sku || codigoPrincipal).trim();
  const descripcion = String(b.descripcion || '').trim();
  const idDepto = Number(b.id_departamento);
  const idUnidad = Number(b.id_unidad_venta || 1);
  const idProveedor = b.id_proveedor_principal ? Number(b.id_proveedor_principal) : null;
  const idImpuesto = Number(b.id_impuesto || 1);
  const modalidad = ['UNIDAD', 'GRANEL', 'KIT', 'SERVICIO'].includes(String(b.modalidad_venta || 'UNIDAD').toUpperCase())
    ? String(b.modalidad_venta || 'UNIDAD').toUpperCase()
    : 'UNIDAD';

  const costo = redondear2(b.precio_costo);
  const gan = Number.isFinite(Number(b.porcentaje_ganancia)) ? redondear2(b.porcentaje_ganancia) : 20;
  const regla = normalizarReglaRedondeo(b.regla_redondeo);
  const precioVenta =
    b.precio_venta !== undefined && b.precio_venta !== '' && Number.isFinite(Number(b.precio_venta))
      ? redondear2(b.precio_venta)
      : calcularPrecioRedondeado(costo, gan, regla);

  if (!codigoPrincipal || !descripcion || !(costo >= 0) || !(precioVenta >= 0)) {
    throw new AppError(msj('msj2'), 400);
  }
  if (!Number.isInteger(idDepto) || idDepto <= 0) {
    throw new AppError(msj('msj14'), 400);
  }

  const escalas = parseEscalasBody(b.escalas_mayoreo);
  const alternos = parseCodigosAlternos(b.codigos_alternos, codigoPrincipal);
  const componentes = modalidad === 'KIT' && Array.isArray(b.componentes_kit) ? b.componentes_kit : [];
  if (modalidad === 'KIT' && !componentes.length) {
    throw new AppError(msj('msj2', 'Un kit debe incluir componentes'), 400);
  }

  const margenCheck = validarMargenMinimo({ precioCosto: costo, precioVenta, escalas });
  let idAutoriza = null;
  if (!margenCheck.ok) {
    idAutoriza = await verificarPinAdmin(b.pin_admin);
    if (!idAutoriza) {
      throw new AppError(msj('msj15'), 403, 'PIN_REQUERIDO');
    }
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[prev]] = await conn.query('SELECT * FROM producto WHERE id_producto = ? FOR UPDATE', [id]);
    if (!prev) {
      throw new AppError(msj('msj9'), 404);
    }

    const [[deptoRow]] = await conn.query('SELECT id_departamento FROM departamento WHERE id_departamento = ? AND activo = 1', [idDepto]);
    if (!deptoRow) {
      throw new AppError(msj('msj14'), 400);
    }

    await verificarUnicidadCodigos(conn, [codigoPrincipal, ...alternos.map((a) => a.codigo)], sku, id);

    const usaInventario = modalidad === 'SERVICIO' ? 0 : b.usa_inventario === undefined ? prev.usa_inventario : b.usa_inventario ? 1 : 0;
    const manejaLotes = usaInventario && (b.maneja_lotes_caducidad ?? prev.maneja_lotes_caducidad) ? 1 : 0;
    const diasAlerta = Math.max(0, Number(b.dias_alerta_caducidad ?? prev.dias_alerta_caducidad ?? 30));
    const disponibleVenta = b.disponible_venta === undefined ? prev.disponible_venta : b.disponible_venta ? 1 : 0;
    const reqMayoria = b.requiere_mayoria_edad === undefined ? prev.requiere_mayoria_edad : b.requiere_mayoria_edad ? 1 : 0;
    const activo = b.activo === undefined ? prev.activo : b.activo ? 1 : 0;
    const precioMayoreoBase = escalas[0]?.precio_unitario ?? redondear2(b.precio_mayoreo || 0);

    await conn.query(
      `UPDATE producto
       SET id_departamento = ?, id_unidad_venta = ?, id_proveedor_principal = ?, id_impuesto = ?,
           sku = ?, descripcion = ?, nombre_corto_ticket = ?, modalidad_venta = ?,
           precio_costo = ?, porcentaje_ganancia = ?, regla_redondeo = ?, precio_venta = ?, precio_mayoreo = ?,
           usa_inventario = ?, maneja_lotes_caducidad = ?, dias_alerta_caducidad = ?,
           disponible_venta = ?, requiere_mayoria_edad = ?, activo = ?
       WHERE id_producto = ?`,
      [
        idDepto,
        idUnidad,
        idProveedor,
        idImpuesto,
        sku,
        descripcion,
        String(b.nombre_corto_ticket || descripcion).slice(0, 40),
        modalidad,
        costo,
        gan,
        regla,
        precioVenta,
        precioMayoreoBase,
        usaInventario,
        manejaLotes,
        diasAlerta,
        disponibleVenta,
        reqMayoria,
        activo,
        id,
      ]
    );

    await conn.query('DELETE FROM codigo_barras_producto WHERE id_producto = ?', [id]);
    await conn.query(
      `INSERT INTO codigo_barras_producto (id_producto, codigo, tipo, factor_conversion, es_principal, activo)
       VALUES (?, ?, ?, 1.000, 1, 1)`,
      [id, codigoPrincipal, codigoPrincipal.startsWith('290') ? 'INTERNO_290' : b.tipo_codigo || 'EAN13']
    );
    for (const alt of alternos) {
      await conn.query(
        `INSERT INTO codigo_barras_producto (id_producto, codigo, tipo, factor_conversion, es_principal, activo)
         VALUES (?, ?, ?, ?, 0, 1)`,
        [id, alt.codigo, alt.tipo, alt.factor_conversion]
      );
    }

    await conn.query('DELETE FROM producto_escala_mayoreo WHERE id_producto = ?', [id]);
    for (const esc of escalas) {
      await conn.query(
        `INSERT INTO producto_escala_mayoreo (id_producto, nivel, cantidad_minima, cantidad_maxima, precio_unitario, activa)
         VALUES (?, ?, ?, ?, ?, 1)`,
        [id, esc.nivel, esc.cantidad_minima, esc.cantidad_maxima, esc.precio_unitario]
      );
    }

    await conn.query('DELETE FROM producto_kit_componente WHERE id_producto_padre = ?', [id]);
    for (const comp of componentes) {
      const idComp = Number(comp.id_producto_componente);
      const cantComp = redondear3(comp.cantidad_componente);
      if (!Number.isInteger(idComp) || idComp === id || !(cantComp > 0)) {
        throw new AppError(msj('msj2', 'Componente de kit inválido'), 400);
      }
      await conn.query(
        `INSERT INTO producto_kit_componente (id_producto_padre, id_producto_componente, cantidad_componente)
         VALUES (?, ?, ?)`,
        [id, idComp, cantComp]
      );
    }

    await registrarHistorialTarifa(conn, {
      idProducto: id,
      idUsuario: req.user.id_usuario,
      idUsuarioAutoriza: idAutoriza,
      origenCambio: 'EDICION_MANUAL',
      costoAnterior: prev.precio_costo,
      costoNuevo: costo,
      precioAnterior: prev.precio_venta,
      precioNuevo: precioVenta,
      motivo,
    });

    if (usaInventario && (b.stock_minimo !== undefined || b.stock_maximo !== undefined)) {
      const idAlmacen = Number(b.id_almacen || 1);
      const stockMinimo = Math.max(0, redondear3(b.stock_minimo || 0));
      const stockMaximo = Math.max(0, redondear3(b.stock_maximo || 0));
      if (stockMaximo > 0 && stockMaximo < stockMinimo) {
        throw new AppError(msj('msj2', 'Stock máximo menor al mínimo'), 400);
      }
      await conn.query(
        `INSERT INTO inventario_stock (id_producto, id_almacen, stock_actual, stock_minimo, stock_maximo, costo_promedio)
         VALUES (?, ?, 0.000, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           stock_minimo = VALUES(stock_minimo),
           stock_maximo = VALUES(stock_maximo)`,
        [id, idAlmacen, stockMinimo, stockMaximo, costo]
      );
    }

    await conn.commit();
    res.json({ id_producto: id, mensaje: msj('msj12') });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function darBajaProducto(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError(msj('msj2'), 400);
  const modo = String(req.query.modo || req.body?.modo || 'ELIMINAR').toUpperCase();
  const motivo = String(req.body?.motivo || 'Baja desde administración de catálogo').trim();

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[prod]] = await conn.query('SELECT * FROM producto WHERE id_producto = ? FOR UPDATE', [id]);
    if (!prod) throw new AppError(msj('msj9'), 404);

    const [[vta], [kdx], [ajt], [trs], [kitRef]] = await Promise.all([
      conn.query('SELECT COUNT(*) AS c FROM int_detalle_venta WHERE id_producto = ?', [id]),
      conn.query('SELECT COUNT(*) AS c FROM movimiento_inventario WHERE id_producto = ?', [id]),
      conn.query('SELECT COUNT(*) AS c FROM detalle_ajuste_inventario WHERE id_producto = ?', [id]),
      conn.query('SELECT COUNT(*) AS c FROM detalle_traspaso WHERE id_producto = ?', [id]),
      conn.query('SELECT COUNT(*) AS c FROM producto_kit_componente WHERE id_producto_componente = ?', [id]),
    ]);

    const tieneHistorial =
      Number(vta[0].c) > 0 ||
      Number(kdx[0].c) > 0 ||
      Number(ajt[0].c) > 0 ||
      Number(trs[0].c) > 0 ||
      Number(kitRef[0].c) > 0;

    if (tieneHistorial && modo !== 'INACTIVAR') {
      throw new AppError(msj('msj17'), 409, 'TIENE_HISTORIAL', { tiene_historial: true });
    }

    if (modo === 'INACTIVAR' || tieneHistorial) {
      await conn.query('UPDATE producto SET activo = 0, disponible_venta = 0 WHERE id_producto = ?', [id]);
      await registrarHistorialTarifa(conn, {
        idProducto: id,
        idUsuario: req.user.id_usuario,
        origenCambio: 'BAJA_LOGICA',
        costoAnterior: prod.precio_costo,
        costoNuevo: prod.precio_costo,
        precioAnterior: prod.precio_venta,
        precioNuevo: prod.precio_venta,
        motivo: `${motivo} (Inactivación)`,
      });
      await conn.commit();
      return res.json({ id_producto: id, tipo_baja: 'LOGICA', activo: 0, mensaje: msj('msj18') });
    }

    await registrarHistorialTarifa(conn, {
      idProducto: id,
      idUsuario: req.user.id_usuario,
      origenCambio: 'BAJA_FISICA',
      costoAnterior: prod.precio_costo,
      costoNuevo: 0,
      precioAnterior: prod.precio_venta,
      precioNuevo: 0,
      motivo: `${motivo} (Eliminación definitiva de ${prod.sku})`,
    });

    await conn.query('DELETE FROM producto_kit_componente WHERE id_producto_padre = ?', [id]);
    await conn.query('DELETE FROM inventario_stock WHERE id_producto = ? AND stock_actual = 0', [id]);
    await conn.query('DELETE FROM producto WHERE id_producto = ?', [id]);
    await conn.commit();
    res.json({ id_producto: id, tipo_baja: 'FISICA', eliminado: true, mensaje: msj('msj18') });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

export async function listarHistorialTarifas(req, res) {
  const idProd = req.query.id_producto ? Number(req.query.id_producto) : null;
  const params = [];
  let where = '';
  if (idProd) {
    where = 'WHERE h.id_producto = ?';
    params.push(idProd);
  }
  const [rows] = await pool.query(
    `SELECT h.id_historial_precio, h.id_producto, h.origen_cambio,
            h.costo_anterior, h.costo_nuevo, h.precio_anterior, h.precio_nuevo,
            h.motivo, h.fecha_cambio,
            COALESCE(p.descripcion, CONCAT('Producto #', h.id_producto)) AS producto,
            u.nombre_completo AS responsable
     FROM historial_precio_costo h
     LEFT JOIN producto p ON p.id_producto = h.id_producto
     LEFT JOIN int_usuario u ON u.id_usuario = h.id_usuario
     ${where}
     ORDER BY h.fecha_cambio DESC, h.id_historial_precio DESC
     LIMIT 100`,
    params
  );
  res.json(rows);
}

// MP-CU11: Administrar departamentos
export async function listarDepartamentos(req, res) {
  const q = String(req.query.q || '').trim();
  const params = [];
  let where = 'WHERE d.activo = 1';
  if (q) {
    where += ' AND (d.nombre LIKE ? OR d.codigo LIKE ?)';
    params.push(`%${q}%`, `%${q}%`);
  }
  const [rows] = await pool.query(
    `SELECT d.id_departamento, d.codigo, d.nombre, d.descripcion, d.margen_utilidad_sugerido,
            d.es_predeterminado, d.restringir_credito,
            COUNT(p.id_producto) AS total_productos
     FROM departamento d
     LEFT JOIN producto p ON p.id_departamento = d.id_departamento AND p.activo = 1
     ${where}
     GROUP BY d.id_departamento
     ORDER BY d.es_predeterminado DESC, d.nombre ASC`,
    params
  );
  res.json({
    items: rows,
    mensaje: rows.length ? '' : msj('msj9'),
  });
}

export async function crearDepartamento(req, res) {
  const nombre = String(req.body?.nombre || '').trim();
  const codigo = String(req.body?.codigo || '').trim().toUpperCase() || `DEP-${Date.now().toString().slice(-5)}`;
  const margen = Number.isFinite(Number(req.body?.margen_utilidad_sugerido))
    ? redondear2(req.body.margen_utilidad_sugerido)
    : 20.0;

  if (!nombre) {
    throw new AppError(msj('msj2'), 400);
  }

  const [[dup]] = await pool.query(
    'SELECT id_departamento FROM departamento WHERE LOWER(nombre) = LOWER(?) OR UPPER(codigo) = UPPER(?) LIMIT 1',
    [nombre, codigo]
  );
  if (dup) {
    throw new AppError(msj('msj2', 'El departamento ya existe'), 409);
  }

  const [ins] = await pool.query(
    `INSERT INTO departamento (codigo, nombre, descripcion, margen_utilidad_sugerido, es_predeterminado, activo)
     VALUES (?, ?, ?, ?, 0, 1)`,
    [codigo.slice(0, 20), nombre.slice(0, 80), req.body?.descripcion || null, margen]
  );

  res.status(201).json({
    id_departamento: Number(ins.insertId),
    codigo,
    nombre,
    mensaje: msj('msj18'),
  });
}

export async function eliminarDepartamento(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError(msj('msj2'), 400);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [[dep]] = await conn.query('SELECT * FROM departamento WHERE id_departamento = ? FOR UPDATE', [id]);
    if (!dep) throw new AppError(msj('msj14'), 404);
    if (dep.es_predeterminado) {
      throw new AppError(msj('msj14'), 409);
    }

    const [upd] = await conn.query(
      'UPDATE producto SET id_departamento = 1 WHERE id_departamento = ?',
      [id]
    );
    await conn.query('DELETE FROM departamento WHERE id_departamento = ?', [id]);

    await conn.commit();
    res.json({
      eliminado: true,
      reasignados: Number(upd.affectedRows || 0),
      mensaje: msj('msj18'),
    });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// MP-CU12: Promociones
export async function listarPromociones(_req, res) {
  const [rows] = await pool.query(
    `SELECT pr.*, p.sku, p.descripcion AS producto, p.precio_venta AS precio_normal, p.precio_costo,
            COALESCE(MAX(CASE WHEN cb.es_principal = 1 THEN cb.codigo END), p.sku) AS codigo_barras
     FROM promocion_producto pr
     JOIN producto p ON p.id_producto = pr.id_producto
     LEFT JOIN codigo_barras_producto cb ON cb.id_producto = p.id_producto AND cb.activo = 1
     WHERE pr.activa = 1
     GROUP BY pr.id_promocion
     ORDER BY pr.id_promocion DESC`
  );
  res.json(rows);
}

export async function crearPromocion(req, res) {
  const b = req.body || {};
  const idProducto = Number(b.id_producto);
  const nombre = String(b.nombre_promocion || '').trim();
  const cantDesde = redondear3(b.cantidad_desde);
  const cantHasta = redondear3(b.cantidad_hasta);
  const precioPromo = redondear2(b.precio_promocional);
  const fechaInicio = String(b.fecha_inicio || '').slice(0, 10);
  const fechaFin = String(b.fecha_fin || '').slice(0, 10);

  if (!Number.isInteger(idProducto) || !nombre || !(cantDesde > 0) || cantHasta < cantDesde || !(precioPromo >= 0) || !fechaInicio || !fechaFin) {
    throw new AppError(msj('msj2'), 400);
  }
  if (fechaInicio > fechaFin) {
    throw new AppError(msj('msj19', 'fecha inicial posterior a fecha final'), 400);
  }

  const [[prod]] = await pool.query('SELECT id_producto, precio_costo FROM producto WHERE id_producto = ? AND activo = 1', [idProducto]);
  if (!prod) {
    throw new AppError(msj('msj9'), 404);
  }

  const check = validarMargenMinimo({ precioCosto: prod.precio_costo, precioVenta: prod.precio_costo, precioPromocional: precioPromo });
  let autorizadaBajoCosto = 0;
  if (!check.ok) {
    const idAdmin = await verificarPinAdmin(b.pin_admin);
    if (!idAdmin) {
      throw new AppError(msj('msj15'), 403, 'PIN_REQUERIDO');
    }
    autorizadaBajoCosto = 1;
  }

  const [ins] = await pool.query(
    `INSERT INTO promocion_producto (
      id_producto, id_usuario_crea, nombre_promocion,
      cantidad_desde, cantidad_hasta, precio_promocional,
      fecha_inicio, fecha_fin, autorizada_bajo_costo, activa
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [idProducto, req.user.id_usuario, nombre, cantDesde, cantHasta, precioPromo, fechaInicio, fechaFin, autorizadaBajoCosto]
  );

  res.status(201).json({ id_promocion: Number(ins.insertId), mensaje: msj('msj18') });
}

export async function eliminarPromocion(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) throw new AppError(msj('msj2'), 400);
  const [upd] = await pool.query('UPDATE promocion_producto SET activa = 0 WHERE id_promocion = ?', [id]);
  if (!upd.affectedRows) throw new AppError(msj('msj9'), 404);
  res.json({ eliminado: true, mensaje: msj('msj18') });
}

// MP-CU13: Importar desde Excel
export async function descargarPlantillaExcel(_req, res) {
  const buf = await generarPlantillaImportacionBuffer();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="plantilla_productos_abarrotec.xlsx"');
  res.send(buf);
}

export async function prevalidarImportacion(req, res) {
  if (!req.file) {
    throw new AppError(msj('msj19'), 400);
  }
  const resultado = await prevalidarArchivoExcel({
    buffer: req.file.buffer,
    originalname: req.file.originalname,
    modo: req.body?.modo,
  });
  res.json(resultado);
}

export async function confirmarImportacion(req, res) {
  const { filas, modo, pin_admin } = req.body || {};
  if (!Array.isArray(filas) || !filas.length) {
    throw new AppError(msj('msj2'), 400);
  }
  const requierePin = filas.some((f) => f?.ok && Number(f.precio_venta) < Number(f.precio_costo));
  let idAutoriza = null;
  if (requierePin) {
    idAutoriza = await verificarPinAdmin(pin_admin);
    if (!idAutoriza) {
      throw new AppError(msj('msj15'), 403, 'PIN_REQUERIDO');
    }
  }
  const out = await confirmarImportacionExcel({
    filas,
    modo,
    idUsuario: req.user.id_usuario,
    idUsuarioAutoriza: idAutoriza,
  });
  res.json(out);
}

// MP-CU15: Exportar listado
export async function exportarCatalogo(req, res) {
  const rows = await consultarCatalogoRows(req.query);
  if (!rows.length) throw new AppError(msj('msj9'), 404);
  const items = await enriquecerProductos(rows, req.user.rol);

  await enviarArchivoTabla(res, {
    formato: req.query.formato || 'xlsx',
    filenameBase: 'catalogo_productos_abarrotec',
    sheetName: 'Catalogo',
    columns: [
      { header: 'Código', key: 'codigo_barras_principal', width: 18 },
      { header: 'SKU', key: 'sku', width: 14 },
      { header: 'Descripción', key: 'descripcion', width: 32 },
      { header: 'Departamento', key: 'departamento', width: 22 },
      { header: 'Modalidad', key: 'modalidad_venta', width: 12 },
      { header: 'Unidad', key: 'unidad_venta', width: 10 },
      { header: 'Precio Costo', key: 'precio_costo', width: 14, numFmt: '$#,##0.00' },
      { header: 'Precio Venta', key: 'precio_venta', width: 14, numFmt: '$#,##0.00' },
      { header: 'Mayoreo', key: 'mayoreo_resumen', width: 24 },
      { header: 'Stock / Armable', key: 'stock_total', width: 14, numFmt: '0.000' },
    ],
    rows: items,
  });
}

// MP-CU16: Historial de ventas por producto
function resolverRangoFechas(query) {
  const hoyDate = new Date();
  const hoy = hoyDate.toISOString().slice(0, 10);
  const periodo = String(query.periodo || 'PERSONALIZADO').toUpperCase();
  if (periodo === 'HOY') {
    return { fechaInicio: hoy, fechaFin: hoy };
  }
  if (periodo === 'SEMANA') {
    const start = new Date(hoyDate);
    start.setDate(start.getDate() - 7);
    return { fechaInicio: start.toISOString().slice(0, 10), fechaFin: hoy };
  }
  if (periodo === 'MES') {
    const start = `${hoy.slice(0, 8)}01`;
    return { fechaInicio: start, fechaFin: hoy };
  }
  return {
    fechaInicio: String(query.fecha_inicio || '2026-01-01').slice(0, 10),
    fechaFin: String(query.fecha_fin || hoy).slice(0, 10),
  };
}

async function queryHistorialVentas(query) {
  const { fechaInicio, fechaFin } = resolverRangoFechas(query);
  if (fechaInicio > fechaFin) {
    throw new AppError(msj('msj19', 'fecha inicial posterior a fecha final'), 400);
  }

  const clauses = ["v.estado = 'COMPLETADA'", 'DATE(v.fecha_hora) >= ?', 'DATE(v.fecha_hora) <= ?'];
  const params = [fechaInicio, fechaFin];

  if (query.caja && String(query.caja).toUpperCase() !== 'TODAS') {
    clauses.push('ct.caja_numero = ?');
    params.push(String(query.caja).trim());
  }
  if (query.id_departamento) {
    clauses.push('p.id_departamento = ?');
    params.push(Number(query.id_departamento));
  }

  const [rows] = await pool.query(
    `SELECT p.id_producto,
            COALESCE(cb.codigo_principal, cb.codigo_alterno, p.sku) AS codigo,
            p.descripcion,
            d.nombre AS departamento,
            p.precio_venta,
            ROUND(SUM(dv.cantidad), 3) AS cantidad_vendida,
            ROUND(SUM(dv.importe), 2) AS importe_total
     FROM int_detalle_venta dv
     JOIN int_venta v ON v.id_venta = dv.id_venta
     JOIN int_caja_turno ct ON ct.id_turno = v.id_turno
     JOIN producto p ON p.id_producto = dv.id_producto
     JOIN departamento d ON d.id_departamento = p.id_departamento
     LEFT JOIN (
       SELECT id_producto,
              MAX(CASE WHEN es_principal = 1 THEN codigo END) AS codigo_principal,
              MIN(codigo) AS codigo_alterno
       FROM codigo_barras_producto
       WHERE activo = 1
       GROUP BY id_producto
     ) cb ON cb.id_producto = p.id_producto
     WHERE ${clauses.join(' AND ')}
     GROUP BY p.id_producto, p.sku, p.descripcion, d.nombre, p.precio_venta, cb.codigo_principal, cb.codigo_alterno
     ORDER BY importe_total DESC, p.descripcion ASC`,
    params
  );

  const totalVendido = redondear2(rows.reduce((s, r) => s + Number(r.importe_total || 0), 0));
  const totalUnidades = redondear3(rows.reduce((s, r) => s + Number(r.cantidad_vendida || 0), 0));
  return { fecha_inicio: fechaInicio, fecha_fin: fechaFin, items: rows, total_vendido: totalVendido, total_unidades: totalUnidades };
}

export async function obtenerHistorialVentas(req, res) {
  const data = await queryHistorialVentas(req.query);
  res.json({
    ...data,
    mensaje: data.items.length ? '' : msj('msj9'),
  });
}

export async function exportarHistorialVentas(req, res) {
  const data = await queryHistorialVentas(req.query);
  if (!data.items.length) throw new AppError(msj('msj9'), 404);
  await enviarArchivoTabla(res, {
    formato: req.query.formato || 'xlsx',
    filenameBase: `ventas_producto_${data.fecha_inicio}_${data.fecha_fin}`,
    sheetName: 'Historial_Ventas',
    columns: [
      { header: 'Código', key: 'codigo', width: 18 },
      { header: 'Descripción', key: 'descripcion', width: 34 },
      { header: 'Departamento', key: 'departamento', width: 22 },
      { header: 'Cantidad', key: 'cantidad_vendida', width: 14, numFmt: '0.000' },
      { header: 'Precio Venta', key: 'precio_venta', width: 14, numFmt: '$#,##0.00' },
      { header: 'Importe Total', key: 'importe_total', width: 16, numFmt: '$#,##0.00' },
    ],
    rows: data.items,
  });
}

// MP-CU17: Generar etiquetas PDF con código de barras
export async function generarEtiquetasPdf(req, res) {
  const b = req.body || {};
  const items = Array.isArray(b.items) ? b.items : [];
  if (!items.length || items.some((i) => !Number.isInteger(Number(i.id_producto)) || !(Number(i.copias) >= 1))) {
    throw new AppError(msj('msj2'), 400);
  }

  const conn = await pool.getConnection();
  const resolved = [];
  try {
    await conn.beginTransaction();

    for (const item of items) {
      const idProd = Number(item.id_producto);
      const [[prod]] = await conn.query(
        `SELECT p.id_producto, p.sku, p.descripcion, p.precio_venta, uv.codigo AS unidad_venta
         FROM producto p
         JOIN unidad_medida uv ON uv.id_unidad = p.id_unidad_venta
         WHERE p.id_producto = ? AND p.activo = 1`,
        [idProd]
      );
      if (!prod) {
        throw new AppError(msj('msj9'), 404);
      }

      const [codigos] = await conn.query(
        'SELECT codigo, tipo, es_principal FROM codigo_barras_producto WHERE id_producto = ? AND activo = 1 ORDER BY (tipo = \'INTERNO_290\') DESC, es_principal DESC',
        [idProd]
      );

      let codigoElegido = codigos[0]?.codigo || '';
      if (!codigoElegido || item.forzar_290) {
        const ya290 = codigos.find((c) => c.tipo === 'INTERNO_290');
        if (ya290) {
          codigoElegido = ya290.codigo;
        } else {
          const code = generarEan13ConDigito(`290${String(idProd).padStart(9, '0').slice(-9)}`);
          const [[exist]] = await conn.query('SELECT 1 FROM codigo_barras_producto WHERE codigo = ? LIMIT 1', [code]);
          const uniqueCode = exist
            ? generarEan13ConDigito(`290${String(Math.floor(100000000 + Math.random() * 899999999))}`)
            : code;
          await conn.query(
            `INSERT INTO codigo_barras_producto (id_producto, codigo, tipo, factor_conversion, es_principal, activo)
             VALUES (?, ?, 'INTERNO_290', 1.000, ?, 1)`,
            [idProd, uniqueCode, codigos.length === 0 ? 1 : 0]
          );
          codigoElegido = uniqueCode;
        }
      }

      resolved.push({
        id_producto: idProd,
        codigo: codigoElegido,
        descripcion: prod.descripcion,
        precio_venta: Number(prod.precio_venta),
        unidad_venta: prod.unidad_venta,
        copias: Math.floor(Number(item.copias)),
      });
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  const pdf = await generarEtiquetasPdfBuffer({
    items: resolved,
    formato: b.formato || 'ADHESIVA_58',
    incluirPrecio: b.incluir_precio !== false,
    incluirUnidad: b.incluir_unidad !== false,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="etiquetas_abarrotec.pdf"');
  res.setHeader('X-Mensaje', msj('msj18'));
  res.send(pdf);
}

// MP-CU18: Actualización masiva de precios
function calcularAjusteMasivoFila(prod, params) {
  const { campo, tipo_ajuste, valor, aplicar_redondeo } = params;
  const valNum = Number(valor);
  let costoNvo = redondear2(prod.precio_costo);
  let ventaNva = redondear2(prod.precio_venta);

  const ajustarMonto = (base) => {
    if (tipo_ajuste === 'INCREMENTO_PCT') return redondear2(base * (1 + valNum / 100));
    if (tipo_ajuste === 'DECREMENTO_PCT') return redondear2(base * (1 - valNum / 100));
    return redondear2(base + valNum);
  };

  if (campo === 'COSTO_Y_VENTA') {
    costoNvo = Math.max(0, ajustarMonto(costoNvo));
    ventaNva = aplicar_redondeo
      ? calcularPrecioRedondeado(costoNvo, prod.porcentaje_ganancia, prod.regla_redondeo)
      : redondear2(costoNvo * (1 + Number(prod.porcentaje_ganancia) / 100));
  } else {
    const baseVenta = Math.max(0, ajustarMonto(ventaNva));
    ventaNva = aplicar_redondeo
      ? calcularPrecioRedondeado(baseVenta, 0, prod.regla_redondeo)
      : baseVenta;
  }

  const margenNvo = calcularPorcentajeGanancia(costoNvo, ventaNva);
  return {
    id_producto: Number(prod.id_producto),
    sku: prod.sku,
    descripcion: prod.descripcion,
    departamento: prod.departamento,
    costo_anterior: redondear2(prod.precio_costo),
    costo_nuevo: costoNvo,
    precio_anterior: redondear2(prod.precio_venta),
    precio_nuevo: ventaNva,
    margen_resultante: margenNvo,
    bajo_costo: ventaNva < costoNvo,
  };
}

async function prepararMasivo(body) {
  const criterio = String(body?.criterio || 'DEPARTAMENTO').toUpperCase();
  const idCriterio = Number(body?.id_criterio);
  const campo = String(body?.campo || 'SOLO_VENTA').toUpperCase();
  const tipoAjuste = String(body?.tipo_ajuste || 'INCREMENTO_PCT').toUpperCase();
  const valor = Number(body?.valor);
  const motivo = String(body?.motivo || '').trim();
  const aplicarRedondeo = body?.aplicar_redondeo !== false;

  if (!motivo || !Number.isInteger(idCriterio) || !Number.isFinite(valor)) {
    throw new AppError(msj('msj2'), 400);
  }
  if ((tipoAjuste === 'INCREMENTO_PCT' || tipoAjuste === 'DECREMENTO_PCT') && valor < 0) {
    throw new AppError(msj('msj2', 'Porcentaje inválido'), 400);
  }

  const colFiltro = criterio === 'PROVEEDOR' ? 'p.id_proveedor_principal = ?' : 'p.id_departamento = ?';
  const [prods] = await pool.query(
    `SELECT p.id_producto, p.sku, p.descripcion, p.precio_costo, p.porcentaje_ganancia, p.regla_redondeo, p.precio_venta,
            d.nombre AS departamento
     FROM producto p
     JOIN departamento d ON d.id_departamento = p.id_departamento
     WHERE p.activo = 1 AND ${colFiltro}
     ORDER BY p.descripcion ASC`,
    [idCriterio]
  );

  if (!prods.length) {
    return { items: [], requiere_pin: false, motivo, mensaje: msj('msj9') };
  }

  const items = prods.map((p) =>
    calcularAjusteMasivoFila(p, { campo, tipo_ajuste: tipoAjuste, valor, aplicar_redondeo: aplicarRedondeo })
  );
  const requierePin = items.some((it) => it.bajo_costo);

  return {
    items,
    requiere_pin: requierePin,
    motivo,
    mensaje: requierePin ? msj('msj15') : '',
  };
}

export async function previewActualizacionMasiva(req, res) {
  const data = await prepararMasivo(req.body);
  res.json(data);
}

export async function aplicarActualizacionMasiva(req, res) {
  const preview = await prepararMasivo(req.body);
  if (!preview.items.length) {
    throw new AppError(msj('msj9'), 404);
  }

  let idAutoriza = null;
  if (preview.requiere_pin) {
    idAutoriza = await verificarPinAdmin(req.body?.pin_admin);
    if (!idAutoriza) {
      throw new AppError(msj('msj15'), 403, 'PIN_REQUERIDO');
    }
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    for (const it of preview.items) {
      const [[cur]] = await conn.query('SELECT id_producto FROM producto WHERE id_producto = ? FOR UPDATE', [it.id_producto]);
      if (!cur) continue;

      await conn.query(
        'UPDATE producto SET precio_costo = ?, precio_venta = ?, porcentaje_ganancia = ? WHERE id_producto = ?',
        [it.costo_nuevo, it.precio_nuevo, it.margen_resultante, it.id_producto]
      );

      await registrarHistorialTarifa(conn, {
        idProducto: it.id_producto,
        idUsuario: req.user.id_usuario,
        idUsuarioAutoriza: idAutoriza,
        origenCambio: 'ACTUALIZACION_MASIVA',
        costoAnterior: it.costo_anterior,
        costoNuevo: it.costo_nuevo,
        precioAnterior: it.precio_anterior,
        precioNuevo: it.precio_nuevo,
        motivo: preview.motivo,
      });
    }

    await conn.commit();
    res.json({ actualizados: preview.items.length, mensaje: msj('msj12') });
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// MP-CU19: Lista comercial de precios (sin costos ni márgenes)
async function queryListaPrecios(query) {
  const idDepto = query.id_departamento ? Number(query.id_departamento) : null;
  const params = [];
  let deptoClause = '';
  if (idDepto) {
    deptoClause = 'AND p.id_departamento = ?';
    params.push(idDepto);
  }

  const [rows] = await pool.query(
    `SELECT p.id_producto, p.sku, p.descripcion, p.modalidad_venta,
            d.nombre AS departamento, uv.codigo AS unidad_venta, p.precio_venta,
            COALESCE(MAX(CASE WHEN cb.es_principal = 1 THEN cb.codigo END), p.sku) AS codigo_barras_principal
     FROM producto p
     JOIN departamento d ON d.id_departamento = p.id_departamento
     JOIN unidad_medida uv ON uv.id_unidad = p.id_unidad_venta
     LEFT JOIN codigo_barras_producto cb ON cb.id_producto = p.id_producto AND cb.activo = 1
     WHERE p.activo = 1 AND p.disponible_venta = 1 ${deptoClause}
     GROUP BY p.id_producto, p.sku, p.descripcion, p.modalidad_venta, d.nombre, uv.codigo, p.precio_venta
     ORDER BY d.nombre ASC, p.descripcion ASC`,
    params
  );

  if (!rows.length) return [];

  const [[escalas], [promos]] = await Promise.all([
    pool.query('SELECT id_producto, cantidad_minima, precio_unitario FROM producto_escala_mayoreo WHERE activa = 1 ORDER BY nivel ASC'),
    pool.query(
      `SELECT id_producto, nombre_promocion, cantidad_desde, cantidad_hasta, precio_promocional
       FROM promocion_producto
       WHERE activa = 1 AND CURDATE() BETWEEN fecha_inicio AND fecha_fin`
    ),
  ]);

  const escMap = new Map();
  for (const e of escalas) {
    const idP = Number(e.id_producto);
    if (!escMap.has(idP)) escMap.set(idP, []);
    escMap.get(idP).push(`${Number(e.cantidad_minima)}+ $${Number(e.precio_unitario).toFixed(2)}`);
  }

  const prMap = new Map();
  for (const pr of promos) {
    const idP = Number(pr.id_producto);
    if (!prMap.has(idP)) prMap.set(idP, []);
    prMap.get(idP).push(`${pr.nombre_promocion} $${Number(pr.precio_promocional).toFixed(2)}`);
  }

  return rows.map((r) => ({
    ...r,
    mayoreo_texto: (escMap.get(Number(r.id_producto)) || []).join(' · '),
    promocion_texto: (prMap.get(Number(r.id_producto)) || []).join(' · '),
  }));
}

export async function obtenerListaPrecios(req, res) {
  const items = await queryListaPrecios(req.query);
  res.json({
    items,
    mensaje: items.length ? '' : msj('msj9'),
  });
}

export async function exportarListaPrecios(req, res) {
  const items = await queryListaPrecios(req.query);
  if (!items.length) throw new AppError(msj('msj9'), 404);

  const formato = String(req.query.formato || 'pdf').toLowerCase();
  const incluirMayoreo = req.query.incluir_mayoreo !== '0';
  const incluirPromociones = req.query.incluir_promociones !== '0';
  const agruparPorDepto = req.query.agrupar_departamento === '1';

  if (formato === 'xlsx') {
    const cols = [
      { header: 'Código', key: 'codigo_barras_principal', width: 18 },
      { header: 'Descripción', key: 'descripcion', width: 32 },
      { header: 'Departamento', key: 'departamento', width: 22 },
      { header: 'Unidad', key: 'unidad_venta', width: 10 },
      { header: 'Precio Público', key: 'precio_venta', width: 14, numFmt: '$#,##0.00' },
    ];
    if (incluirMayoreo) cols.push({ header: 'Mayoreo', key: 'mayoreo_texto', width: 26 });
    if (incluirPromociones) cols.push({ header: 'Promociones', key: 'promocion_texto', width: 26 });

    return await enviarArchivoTabla(res, {
      formato: 'xlsx',
      filenameBase: 'lista_comercial_precios',
      sheetName: 'Lista_Precios',
      columns: cols,
      rows: items,
    });
  }

  const pdf = await generarListaPreciosPdfBuffer({
    items,
    incluirMayoreo,
    incluirPromociones,
    agruparPorDepto,
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="lista_comercial_precios.pdf"');
  res.setHeader('X-Mensaje', msj('msj18'));
  res.send(pdf);
}

// RNF7: Corte histórico anual cifrado
export async function obtenerCorteAnual(req, res) {
  const anio = req.query.anio ? Number(req.query.anio) : new Date().getFullYear();
  if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) {
    throw new AppError(msj('msj2'), 400);
  }
  const corte = await generarCorteAnualCifrado(anio, true);
  res.json(corte);
}
