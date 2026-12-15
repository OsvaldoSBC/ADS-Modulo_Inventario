import ExcelJS from 'exceljs';
import { pool } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { msj } from '../utils/mensajes.js';
import {
  calcularPorcentajeGanancia,
  normalizarReglaRedondeo,
  redondear2,
  redondear3,
  registrarHistorialTarifa,
} from './ServicioPrecio.js';

const HEADERS_REQUERIDOS = ['codigo_barras', 'descripcion', 'departamento', 'precio_costo', 'precio_venta'];

function normHeader(val) {
  return String(val || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function cellText(cellValue) {
  if (cellValue === null || cellValue === undefined) return '';
  if (typeof cellValue === 'object' && cellValue.text !== undefined) return String(cellValue.text).trim();
  if (typeof cellValue === 'object' && cellValue.result !== undefined) return String(cellValue.result).trim();
  return String(cellValue).trim();
}

export async function generarPlantillaImportacionBuffer() {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Abarrotec POS';
  const ws = wb.addWorksheet('Plantilla_Productos');

  ws.columns = [
    { header: 'codigo_barras', key: 'codigo_barras', width: 20 },
    { header: 'sku', key: 'sku', width: 16 },
    { header: 'descripcion', key: 'descripcion', width: 32 },
    { header: 'departamento', key: 'departamento', width: 22 },
    { header: 'modalidad_venta', key: 'modalidad_venta', width: 16 },
    { header: 'unidad_medida', key: 'unidad_medida', width: 14 },
    { header: 'impuesto', key: 'impuesto', width: 12 },
    { header: 'precio_costo', key: 'precio_costo', width: 14 },
    { header: 'porcentaje_ganancia', key: 'porcentaje_ganancia', width: 18 },
    { header: 'regla_redondeo', key: 'regla_redondeo', width: 16 },
    { header: 'precio_venta', key: 'precio_venta', width: 14 },
    { header: 'usa_inventario', key: 'usa_inventario', width: 14 },
    { header: 'stock_inicial', key: 'stock_inicial', width: 14 },
    { header: 'stock_minimo', key: 'stock_minimo', width: 14 },
  ];

  const headerRow = ws.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF5E35B1' } };

  ws.addRow({
    codigo_barras: '7501000880019',
    sku: 'GAL-001',
    descripcion: 'Galletas Marías 170 g',
    departamento: 'Abarrotes',
    modalidad_venta: 'UNIDAD',
    unidad_medida: 'PZA',
    impuesto: 'IVA16',
    precio_costo: 14.0,
    porcentaje_ganancia: 28.57,
    regla_redondeo: '00',
    precio_venta: 18.0,
    usa_inventario: 1,
    stock_inicial: 24,
    stock_minimo: 6,
  });

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

export async function prevalidarArchivoExcel({ buffer, originalname = '', modo = 'ACTUALIZAR_Y_AGREGAR' }) {
  const startedAt = Date.now();
  if (!buffer || !/\.(xlsx|xls)$/i.test(String(originalname))) {
    throw new AppError(msj('msj19'), 400);
  }

  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    throw new AppError(msj('msj19'), 400);
  }

  const ws = wb.worksheets[0];
  if (!ws || ws.rowCount < 2) {
    throw new AppError(msj('msj19'), 400);
  }

  const headerMap = new Map();
  ws.getRow(1).eachCell((cell, colNumber) => {
    const key = normHeader(cellText(cell.value));
    if (key) headerMap.set(key, colNumber);
  });

  for (const reqCol of HEADERS_REQUERIDOS) {
    if (!headerMap.has(reqCol)) {
      throw new AppError(msj('msj19', `falta columna ${reqCol}`), 400);
    }
  }

  const modoNorm = String(modo).toUpperCase() === 'SOLO_AGREGAR' ? 'SOLO_AGREGAR' : 'ACTUALIZAR_Y_AGREGAR';

  const [[deptos], [unidades], [impuestos], [productosDb], [codigosDb]] = await Promise.all([
    pool.query('SELECT id_departamento, codigo, nombre FROM departamento WHERE activo = 1'),
    pool.query('SELECT id_unidad, codigo FROM unidad_medida'),
    pool.query('SELECT id_impuesto, codigo FROM impuesto WHERE activo = 1'),
    pool.query('SELECT id_producto, sku FROM producto'),
    pool.query('SELECT id_producto, codigo FROM codigo_barras_producto WHERE activo = 1'),
  ]);

  const deptoByName = new Map(deptos.map((d) => [d.nombre.trim().toLowerCase(), d]));
  const deptoByCode = new Map(deptos.map((d) => [d.codigo.trim().toLowerCase(), d]));
  const unidadByCode = new Map(unidades.map((u) => [u.codigo.trim().toUpperCase(), u.id_unidad]));
  const impByCode = new Map(impuestos.map((i) => [i.codigo.trim().toUpperCase(), i.id_impuesto]));
  const prodBySku = new Map(productosDb.map((p) => [p.sku.trim().toUpperCase(), Number(p.id_producto)]));
  const skuById = new Map(productosDb.map((p) => [Number(p.id_producto), p.sku.trim().toUpperCase()]));
  const prodByBarcode = new Map(codigosDb.map((c) => [c.codigo.trim(), Number(c.id_producto)]));

  const vistosCodigos = new Set();
  const vistosSkus = new Set();
  const filas = [];
  let countValidas = 0;
  let countErrores = 0;
  let countBajoCosto = 0;

  for (let r = 2; r <= ws.rowCount; r += 1) {
    const row = ws.getRow(r);
    const get = (colName) => {
      const idx = headerMap.get(colName);
      return idx ? cellText(row.getCell(idx).value) : '';
    };

    const codigoBarras = get('codigo_barras');
    const skuRaw = get('sku');
    const descripcion = get('descripcion');
    const departamentoTxt = get('departamento');

    if (!codigoBarras && !skuRaw && !descripcion && !departamentoTxt) {
      continue;
    }

    const sku = (skuRaw || codigoBarras).toUpperCase();
    const modalidadRaw = (get('modalidad_venta') || 'UNIDAD').toUpperCase();
    const modalidad = ['UNIDAD', 'GRANEL', 'KIT', 'SERVICIO'].includes(modalidadRaw) ? modalidadRaw : 'UNIDAD';
    const unidadRaw = (get('unidad_medida') || (modalidad === 'GRANEL' ? 'KG' : 'PZA')).toUpperCase();
    const impuestoRaw = (get('impuesto') || 'IVA16').toUpperCase();

    const costo = Number(get('precio_costo'));
    const venta = Number(get('precio_venta'));
    const regla = normalizarReglaRedondeo(get('regla_redondeo') || 'SIN_REDONDEO');
    const ganRaw = get('porcentaje_ganancia');
    const gan = ganRaw !== '' && Number.isFinite(Number(ganRaw)) ? redondear2(Number(ganRaw)) : calcularPorcentajeGanancia(costo, venta);
    const usaInvRaw = get('usa_inventario');
    const usaInventario = usaInvRaw === '' ? (modalidad === 'SERVICIO' ? 0 : 1) : Number(usaInvRaw) ? 1 : 0;
    const stockInicial = redondear3(Number(get('stock_inicial') || 0));
    const stockMinimo = redondear3(Number(get('stock_minimo') || 0));

    const errores = [];
    let advertencia = '';

    if (!codigoBarras || !descripcion || !Number.isFinite(costo) || costo < 0 || !Number.isFinite(venta) || venta < 0) {
      errores.push(msj('msj2'));
    }

    if (codigoBarras && vistosCodigos.has(codigoBarras)) {
      errores.push(msj('msj13', 'duplicado en el archivo'));
    }
    if (sku && vistosSkus.has(sku)) {
      errores.push(msj('msj13', 'SKU duplicado en el archivo'));
    }

    const idByBarcode = codigoBarras ? prodByBarcode.get(codigoBarras) || null : null;
    const idBySku = sku ? prodBySku.get(sku) || null : null;
    let idProductoExistente = idByBarcode || idBySku || null;

    if (idByBarcode && idBySku && idByBarcode !== idBySku) {
      errores.push(msj('msj13'));
    } else if (idByBarcode && skuRaw && skuById.get(idByBarcode) && skuById.get(idByBarcode) !== sku) {
      errores.push(msj('msj13'));
    } else if (idProductoExistente && modoNorm === 'SOLO_AGREGAR') {
      errores.push(msj('msj13'));
    }

    const deptoObj =
      deptoByName.get(departamentoTxt.trim().toLowerCase()) ||
      deptoByCode.get(departamentoTxt.trim().toLowerCase()) ||
      null;

    if (!deptoObj) {
      errores.push(msj('msj14'));
    }

    if (Number.isFinite(costo) && Number.isFinite(venta) && venta < costo) {
      advertencia = msj('msj15');
      countBajoCosto += 1;
    }

    if (codigoBarras) vistosCodigos.add(codigoBarras);
    if (sku) vistosSkus.add(sku);

    const esValida = errores.length === 0;
    if (esValida) countValidas += 1;
    else countErrores += 1;

    filas.push({
      fila: r,
      accion: idProductoExistente ? 'ACTUALIZAR' : 'CREAR',
      id_producto_existente: idProductoExistente,
      codigo_barras: codigoBarras,
      sku,
      descripcion,
      id_departamento: deptoObj ? Number(deptoObj.id_departamento) : null,
      departamento: deptoObj ? deptoObj.nombre : departamentoTxt,
      id_unidad_venta: unidadByCode.get(unidadRaw) || 1,
      unidad_medida: unidadRaw,
      id_impuesto: impByCode.get(impuestoRaw) || 1,
      impuesto: impuestoRaw,
      modalidad_venta: modalidad,
      precio_costo: redondear2(costo),
      porcentaje_ganancia: gan,
      regla_redondeo: regla,
      precio_venta: redondear2(venta),
      usa_inventario: usaInventario,
      stock_inicial: Math.max(0, stockInicial),
      stock_minimo: Math.max(0, stockMinimo),
      ok: esValida,
      bajo_costo: Boolean(advertencia),
      mensaje: errores.length ? errores.join(' | ') : advertencia || 'Válida',
    });

    if (filas.length > 5000) {
      throw new AppError(msj('msj19', 'límite máximo de 5,000 filas excedido'), 400);
    }
  }

  return {
    modo: modoNorm,
    total: filas.length,
    validas: countValidas,
    con_error: countErrores,
    requiere_pin: countBajoCosto > 0,
    filas_bajo_costo: countBajoCosto,
    tiempo_ms: Date.now() - startedAt,
    filas,
  };
}

export async function confirmarImportacionExcel({
  filas = [],
  modo = 'ACTUALIZAR_Y_AGREGAR',
  idUsuario,
  idUsuarioAutoriza = null,
}) {
  const validas = filas.filter((f) => f && f.ok);
  if (!validas.length) {
    throw new AppError(msj('msj2', 'No hay filas válidas para importar'), 400);
  }

  const requiereAutorizacion = validas.some((f) => Number(f.precio_venta) < Number(f.precio_costo));
  if (requiereAutorizacion && !idUsuarioAutoriza) {
    throw new AppError(msj('msj15'), 403, 'PIN_REQUERIDO');
  }

  const conn = await pool.getConnection();
  let creados = 0;
  let actualizados = 0;

  try {
    await conn.beginTransaction();

    const [[almDefault]] = await conn.query(
      'SELECT id_almacen FROM almacen WHERE activo = 1 ORDER BY permite_venta_pos DESC, id_almacen ASC LIMIT 1'
    );
    const idAlmacenDefault = almDefault ? Number(almDefault.id_almacen) : null;

    for (const f of validas) {
      const tipoCodigo = String(f.codigo_barras).startsWith('290') ? 'INTERNO_290' : 'EAN13';

      if (f.id_producto_existente && modo !== 'SOLO_AGREGAR') {
        const [[prev]] = await conn.query(
          'SELECT id_producto, precio_costo, precio_venta FROM producto WHERE id_producto = ? FOR UPDATE',
          [f.id_producto_existente]
        );
        if (!prev) {
          throw new AppError(msj('msj9'), 404);
        }

        await conn.query(
          `UPDATE producto
           SET id_departamento = ?, id_unidad_venta = ?, id_impuesto = ?,
               descripcion = ?, modalidad_venta = ?, precio_costo = ?,
               porcentaje_ganancia = ?, regla_redondeo = ?, precio_venta = ?,
               usa_inventario = ?, activo = 1
           WHERE id_producto = ?`,
          [
            f.id_departamento,
            f.id_unidad_venta,
            f.id_impuesto,
            f.descripcion,
            f.modalidad_venta,
            redondear2(f.precio_costo),
            redondear2(f.porcentaje_ganancia),
            normalizarReglaRedondeo(f.regla_redondeo),
            redondear2(f.precio_venta),
            f.usa_inventario ? 1 : 0,
            f.id_producto_existente,
          ]
        );

        await registrarHistorialTarifa(conn, {
          idProducto: f.id_producto_existente,
          idUsuario,
          idUsuarioAutoriza,
          origenCambio: 'IMPORTACION_EXCEL',
          costoAnterior: prev.precio_costo,
          costoNuevo: f.precio_costo,
          precioAnterior: prev.precio_venta,
          precioNuevo: f.precio_venta,
          motivo: `Importación Excel (fila ${f.fila})`,
        });

        actualizados += 1;
      } else {
        const [ins] = await conn.query(
          `INSERT INTO producto (
            id_departamento, id_unidad_venta, id_impuesto, sku, descripcion,
            nombre_corto_ticket, modalidad_venta, precio_costo, porcentaje_ganancia,
            regla_redondeo, precio_venta, usa_inventario
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            f.id_departamento,
            f.id_unidad_venta,
            f.id_impuesto,
            f.sku,
            f.descripcion,
            String(f.descripcion).slice(0, 40),
            f.modalidad_venta,
            redondear2(f.precio_costo),
            redondear2(f.porcentaje_ganancia),
            normalizarReglaRedondeo(f.regla_redondeo),
            redondear2(f.precio_venta),
            f.usa_inventario ? 1 : 0,
          ]
        );
        const newId = Number(ins.insertId);

        await conn.query(
          `INSERT INTO codigo_barras_producto (id_producto, codigo, tipo, factor_conversion, es_principal, activo)
           VALUES (?, ?, ?, 1.000, 1, 1)`,
          [newId, f.codigo_barras, tipoCodigo]
        );

        await registrarHistorialTarifa(conn, {
          idProducto: newId,
          idUsuario,
          idUsuarioAutoriza,
          origenCambio: 'IMPORTACION_EXCEL',
          costoAnterior: 0,
          costoNuevo: f.precio_costo,
          precioAnterior: 0,
          precioNuevo: f.precio_venta,
          motivo: `Importación Excel (fila ${f.fila})`,
        });

        if (f.usa_inventario && idAlmacenDefault) {
          await conn.query(
            `INSERT INTO inventario_stock (id_producto, id_almacen, stock_actual, stock_minimo, stock_maximo, costo_promedio)
             VALUES (?, ?, ?, ?, 0.000, ?)
             ON DUPLICATE KEY UPDATE stock_minimo = VALUES(stock_minimo)`,
            [newId, idAlmacenDefault, redondear3(f.stock_inicial || 0), redondear3(f.stock_minimo || 0), redondear2(f.precio_costo)]
          );
        }

        creados += 1;
      }
    }

    await conn.commit();
    return {
      creados,
      actualizados,
      total_procesados: creados + actualizados,
      mensaje: msj('msj18', `${creados} creados, ${actualizados} actualizados`),
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
