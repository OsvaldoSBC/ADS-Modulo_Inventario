import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import JsBarcode from 'jsbarcode';

const STORAGE_KEY = 'abarrotec_pos_demo_v2';

const MSJ = {
  msj1: 'Movimiento de inventario registrado correctamente en la bitácora.',
  msj2: 'Faltan campos obligatorios por llenar o contienen valores inválidos. Verifique los campos marcados en rojo.',
  msj3: 'Stock insuficiente en el almacén seleccionado para realizar esta operación.',
  msj4: 'El producto ha alcanzado o descendido de su nivel de stock mínimo; se sugiere reabastecer.',
  msj5: 'Existen lotes próximos a caducar en menos de 30 días.',
  msj6: 'Operación bloqueada: las existencias o la fecha ingresada corresponden a un lote caducado.',
  msj7: 'Este producto no tiene habilitado el control de inventario.',
  msj8: 'Entrada de stock y lote registrada con éxito en el almacén seleccionado.',
  msj9: 'No se encontraron registros ni movimientos para los criterios o periodo seleccionado.',
  msj10: 'Permisos insuficientes: esta operación requiere autorización de Administrador o Empleado de confianza.',
  msj11: 'Producto registrado correctamente en el catálogo y sincronizado con el Módulo de Inventario.',
  msj12: 'Producto actualizado correctamente y cambio registrado en el historial inmutable de precios.',
  msj13: 'Error de registro: el código de barras principal o alterno ya se encuentra asignado a otro artículo activo.',
  msj14: "Debe seleccionar un departamento válido o la categoría '- Sin Departamento -' para continuar.",
  msj15: 'El precio de venta, mayoreo o promoción es inferior al precio de costo; se requiere autorización de Administrador para continuar.',
  msj16: 'Existen productos con descripción similar en el catálogo; verifique antes de guardar para evitar duplicados.',
  msj17: 'El producto cuenta con historial de ventas o movimientos en Kardex; no puede eliminarse físicamente, solo puede marcarse como Inactivo.',
  msj18: 'Operación realizada correctamente en el catálogo de productos.',
  msj19: 'El archivo seleccionado no cumple con el formato o estructura de columnas de la plantilla, o el rango de fechas ingresado es inválido.',
};

const CATALOGO_EXTERNO = {
  '7501055311453': { codigo: '7501055311453', descripcion: 'Agua Natural Bonafont 1 L', precio_sugerido: 14.00 },
  '7501055300075': { codigo: '7501055300075', descripcion: 'Agua Natural Embotellada 1.5 L', precio_sugerido: 15.00 },
  '7501011111014': { codigo: '7501011111014', descripcion: 'Sabritas Originales 45 g', precio_sugerido: 18.00 },
  '7501000112233': { codigo: '7501000112233', descripcion: 'Pan Blanco Grande 680 g', precio_sugerido: 46.00 },
};

function isoDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function isoDateTime(offsetHours = 0) {
  const d = new Date(Date.now() + offsetHours * 3600000);
  return d.toISOString();
}

function makeError(message, status = 400, code = null, details = null) {
  const err = new Error(message);
  err.status = status;
  err.code = code;
  err.details = details;
  return err;
}

function createInitialDb() {
  return {
    seq: 100,
    sucursales: [
      { id_sucursal: 1, codigo: 'SUC-01', nombre: 'Abarrotec Matriz', es_matriz: 1, activa: 1 },
      { id_sucursal: 2, codigo: 'SUC-02', nombre: 'Sucursal Norte', es_matriz: 0, activa: 1 },
    ],
    usuarios: [
      { id_usuario: 1, id_sucursal_principal: 1, nombre_completo: 'Administrador', username: 'admin', password: 'admin123', pin: '1234', rol: 'ADMINISTRADOR', activo: 1 },
      { id_usuario: 2, id_sucursal_principal: 1, nombre_completo: 'Empleado de confianza', username: 'confianza', password: 'confianza123', pin: null, rol: 'EMPLEADO_CONFIANZA', activo: 1 },
      { id_usuario: 3, id_sucursal_principal: 1, nombre_completo: 'Empleado', username: 'empleado', password: 'empleado123', pin: null, rol: 'EMPLEADO', activo: 1 },
    ],
    clientes: [
      { id_cliente: 1, codigo: 'CLI-0001', tipo: 'PUBLICO_GENERAL', nombre_completo: 'Público en General', activo: 1 },
      { id_cliente: 2, codigo: 'CLI-0002', tipo: 'FISICA', nombre_completo: 'María López Hernández', rfc: 'LOHM850412ABC', activo: 1 },
    ],
    cajas: ['CAJA-01', 'CAJA-02'],
    turnos: [
      { id_turno: 1, id_sucursal: 1, id_usuario_empleado: 3, caja_numero: 'CAJA-01', fondo_inicial: 1500, estado: 'ABIERTA' },
      { id_turno: 2, id_sucursal: 1, id_usuario_empleado: 2, caja_numero: 'CAJA-02', fondo_inicial: 1000, estado: 'CERRADA' },
    ],
    departamentos: [
      { id_departamento: 1, codigo: 'SIN-DEPTO', nombre: '- Sin Departamento -', margen_utilidad_sugerido: 0, es_predeterminado: 1, activo: 1 },
      { id_departamento: 2, codigo: 'ABR', nombre: 'Abarrotes', margen_utilidad_sugerido: 25, es_predeterminado: 0, activo: 1 },
      { id_departamento: 3, codigo: 'LAC', nombre: 'Lácteos y Refrigerados', margen_utilidad_sugerido: 22, es_predeterminado: 0, activo: 1 },
      { id_departamento: 4, codigo: 'BEB', nombre: 'Bebidas', margen_utilidad_sugerido: 28, es_predeterminado: 0, activo: 1 },
    ],
    unidades: [
      { id_unidad: 1, codigo: 'PZA', nombre: 'Pieza / Unidad' },
      { id_unidad: 2, codigo: 'KG', nombre: 'Kilogramo' },
      { id_unidad: 3, codigo: 'LT', nombre: 'Litro' },
      { id_unidad: 4, codigo: 'SRV', nombre: 'Servicio' },
    ],
    impuestos: [
      { id_impuesto: 1, codigo: 'IVA16', nombre: 'IVA 16%', tasa: 16 },
      { id_impuesto: 2, codigo: 'TASA0', nombre: 'Tasa 0%', tasa: 0 },
      { id_impuesto: 3, codigo: 'EXENTO', nombre: 'Exento', tasa: 0 },
    ],
    proveedores: [
      { id_proveedor: 1, codigo: 'PROV-01', nombre_comercial: 'Distribuidora Central S.A.', activo: 1 },
      { id_proveedor: 2, codigo: 'PROV-02', nombre_comercial: 'Lácteos y Bebidas del Valle', activo: 1 },
    ],
    almacenes: [
      { id_almacen: 1, id_sucursal: 1, codigo: 'ALM-MOST', nombre: 'Mostrador / Piso de Venta', es_principal_pos: 1, activo: 1 },
      { id_almacen: 2, id_sucursal: 1, codigo: 'ALM-BOD', nombre: 'Bodega Principal', es_principal_pos: 0, activo: 1 },
    ],
    productos: [
      {
        id_producto: 1, sku: 'ARR-001', descripcion: 'Arroz Súper Extra 1 kg', nombre_corto_ticket: 'ARROZ EXTRA 1KG',
        modalidad_venta: 'UNIDAD', id_unidad_venta: 1, id_departamento: 2, id_proveedor_principal: 1, id_impuesto: 2,
        precio_costo: 10.50, porcentaje_ganancia: 42.86, regla_redondeo: '00', precio_venta: 15.00,
        usa_inventario: 1, maneja_lotes_caducidad: 0, dias_alerta_caducidad: 30, disponible_venta: 1, requiere_mayoria_edad: 0, activo: 1,
      },
      {
        id_producto: 2, sku: 'LEC-001', descripcion: 'Leche Entera Pasteurizada 1 L', nombre_corto_ticket: 'LECHE ENTERA 1L',
        modalidad_venta: 'UNIDAD', id_unidad_venta: 1, id_departamento: 3, id_proveedor_principal: 2, id_impuesto: 1,
        precio_costo: 13.80, porcentaje_ganancia: 30.43, regla_redondeo: '00', precio_venta: 18.00,
        usa_inventario: 1, maneja_lotes_caducidad: 1, dias_alerta_caducidad: 30, disponible_venta: 1, requiere_mayoria_edad: 0, activo: 1,
      },
      {
        id_producto: 3, sku: 'FRJ-001', descripcion: 'Frijol Negro a Granel (kg)', nombre_corto_ticket: 'FRIJOL NEGRO KG',
        modalidad_venta: 'GRANEL', id_unidad_venta: 2, id_departamento: 2, id_proveedor_principal: 1, id_impuesto: 2,
        precio_costo: 24.00, porcentaje_ganancia: 25.00, regla_redondeo: '00', precio_venta: 30.00,
        usa_inventario: 1, maneja_lotes_caducidad: 0, dias_alerta_caducidad: 30, disponible_venta: 1, requiere_mayoria_edad: 0, activo: 1,
      },
      {
        id_producto: 4, sku: 'REF-001', descripcion: 'Refresco Cola 600 ml', nombre_corto_ticket: 'REFRESCO 600ML',
        modalidad_venta: 'UNIDAD', id_unidad_venta: 1, id_departamento: 4, id_proveedor_principal: 2, id_impuesto: 1,
        precio_costo: 11.00, porcentaje_ganancia: 36.36, regla_redondeo: '00', precio_venta: 15.00,
        usa_inventario: 1, maneja_lotes_caducidad: 1, dias_alerta_caducidad: 30, disponible_venta: 1, requiere_mayoria_edad: 0, activo: 1,
      },
      {
        id_producto: 5, sku: 'KIT-DES-01', descripcion: 'Despensa Básica Abarrotec', nombre_corto_ticket: 'KIT DESPENSA',
        modalidad_venta: 'KIT', id_unidad_venta: 1, id_departamento: 2, id_proveedor_principal: 1, id_impuesto: 2,
        precio_costo: 55.00, porcentaje_ganancia: 36.36, regla_redondeo: '00', precio_venta: 75.00,
        usa_inventario: 1, maneja_lotes_caducidad: 0, dias_alerta_caducidad: 30, disponible_venta: 1, requiere_mayoria_edad: 0, activo: 1,
      },
      {
        id_producto: 6, sku: 'SRV-REC-01', descripcion: 'Recarga Telefónica Electrónica', nombre_corto_ticket: 'RECARGA TEL',
        modalidad_venta: 'SERVICIO', id_unidad_venta: 4, id_departamento: 1, id_proveedor_principal: null, id_impuesto: 1,
        precio_costo: 48.00, porcentaje_ganancia: 4.17, regla_redondeo: '00', precio_venta: 50.00,
        usa_inventario: 0, maneja_lotes_caducidad: 0, dias_alerta_caducidad: 30, disponible_venta: 1, requiere_mayoria_edad: 0, activo: 1,
      },
    ],
    codigos_barras: [
      { id_codigo: 1, id_producto: 1, codigo: '7501000000011', tipo: 'EAN13', factor_conversion: 1, es_principal: 1, activo: 1 },
      { id_codigo: 2, id_producto: 1, codigo: 'ARR-CAJA-24', tipo: 'ALTERNO', factor_conversion: 24, es_principal: 0, activo: 1 },
      { id_codigo: 3, id_producto: 2, codigo: '7501000000028', tipo: 'EAN13', factor_conversion: 1, es_principal: 1, activo: 1 },
      { id_codigo: 4, id_producto: 3, codigo: '2900000000031', tipo: 'INTERNO_290', factor_conversion: 1, es_principal: 1, activo: 1 },
      { id_codigo: 5, id_producto: 4, codigo: '7501000000042', tipo: 'EAN13', factor_conversion: 1, es_principal: 1, activo: 1 },
      { id_codigo: 6, id_producto: 5, codigo: '2900000000055', tipo: 'INTERNO_290', factor_conversion: 1, es_principal: 1, activo: 1 },
      { id_codigo: 7, id_producto: 6, codigo: '2900000000062', tipo: 'INTERNO_290', factor_conversion: 1, es_principal: 1, activo: 1 },
    ],
    escalas_mayoreo: [
      { id_escala: 1, id_producto: 1, nivel: 1, cantidad_minima: 6, cantidad_maxima: 11, precio_unitario: 14.00 },
      { id_escala: 2, id_producto: 1, nivel: 2, cantidad_minima: 12, cantidad_maxima: 23, precio_unitario: 13.50 },
      { id_escala: 3, id_producto: 1, nivel: 3, cantidad_minima: 24, cantidad_maxima: null, precio_unitario: 13.00 },
      { id_escala: 4, id_producto: 4, nivel: 1, cantidad_minima: 6, cantidad_maxima: null, precio_unitario: 13.00 },
    ],
    componentes_kit: [
      { id_componente: 1, id_producto_padre: 5, id_producto_componente: 1, cantidad_componente: 2 },
      { id_componente: 2, id_producto_padre: 5, id_producto_componente: 3, cantidad_componente: 1 },
      { id_componente: 3, id_producto_padre: 5, id_producto_componente: 2, cantidad_componente: 1 },
    ],
    promociones: [
      {
        id_promocion: 1, id_producto: 4, nombre_promocion: 'Promo 6-Pack Refresco',
        cantidad_desde: 6, cantidad_hasta: 24, precio_promocional: 12.50,
        fecha_inicio: isoDate(0), fecha_fin: isoDate(30), autorizada_bajo_costo: 0, activa: 1,
      },
    ],
    historial_tarifas: [
      { id_historial: 1, id_producto: 1, sku: 'ARR-001', producto: 'Arroz Súper Extra 1 kg', origen_cambio: 'ALTA', precio_costo_anterior: 0, precio_costo_nuevo: 10.50, precio_venta_anterior: 0, precio_venta_nuevo: 15.00, motivo: 'Carga inicial de catálogo', usuario: 'Administrador', autorizador: null, fecha_registro: isoDateTime(-72) },
      { id_historial: 2, id_producto: 2, sku: 'LEC-001', producto: 'Leche Entera Pasteurizada 1 L', origen_cambio: 'ALTA', precio_costo_anterior: 0, precio_costo_nuevo: 13.80, precio_venta_anterior: 0, precio_venta_nuevo: 18.00, motivo: 'Carga inicial de catálogo', usuario: 'Administrador', autorizador: null, fecha_registro: isoDateTime(-72) },
      { id_historial: 3, id_producto: 3, sku: 'FRJ-001', producto: 'Frijol Negro a Granel (kg)', origen_cambio: 'ALTA', precio_costo_anterior: 0, precio_costo_nuevo: 24.00, precio_venta_anterior: 0, precio_venta_nuevo: 30.00, motivo: 'Carga inicial de catálogo', usuario: 'Administrador', autorizador: null, fecha_registro: isoDateTime(-72) },
      { id_historial: 4, id_producto: 4, sku: 'REF-001', producto: 'Refresco Cola 600 ml', origen_cambio: 'ALTA', precio_costo_anterior: 0, precio_costo_nuevo: 11.00, precio_venta_anterior: 0, precio_venta_nuevo: 15.00, motivo: 'Carga inicial de catálogo', usuario: 'Administrador', autorizador: null, fecha_registro: isoDateTime(-72) },
      { id_historial: 5, id_producto: 5, sku: 'KIT-DES-01', producto: 'Despensa Básica Abarrotec', origen_cambio: 'ALTA', precio_costo_anterior: 0, precio_costo_nuevo: 55.00, precio_venta_anterior: 0, precio_venta_nuevo: 75.00, motivo: 'Carga inicial kit despensa básica', usuario: 'Administrador', autorizador: null, fecha_registro: isoDateTime(-72) },
      { id_historial: 6, id_producto: 6, sku: 'SRV-REC-01', producto: 'Recarga Telefónica Electrónica', origen_cambio: 'ALTA', precio_costo_anterior: 0, precio_costo_nuevo: 48.00, precio_venta_anterior: 0, precio_venta_nuevo: 50.00, motivo: 'Carga inicial servicio sin inventario', usuario: 'Administrador', autorizador: null, fecha_registro: isoDateTime(-72) },
    ],
    stock: [
      { id_inventario: 1, id_producto: 1, id_almacen: 1, stock_actual: 47, stock_minimo: 15, stock_maximo: 100, costo_promedio: 10.50 },
      { id_inventario: 2, id_producto: 1, id_almacen: 2, stock_actual: 80, stock_minimo: 30, stock_maximo: 200, costo_promedio: 10.50 },
      { id_inventario: 3, id_producto: 2, id_almacen: 1, stock_actual: 23, stock_minimo: 25, stock_maximo: 60, costo_promedio: 13.80 },
      { id_inventario: 4, id_producto: 3, id_almacen: 1, stock_actual: 22.5, stock_minimo: 10, stock_maximo: 50, costo_promedio: 24.00 },
      { id_inventario: 5, id_producto: 4, id_almacen: 1, stock_actual: 36, stock_minimo: 24, stock_maximo: 120, costo_promedio: 11.00 },
    ],
    lotes: [
      { id_lote: 1, id_inventario: 3, id_producto: 2, id_almacen: 1, numero_lote: 'LOT-LEC-2026A', fecha_ingreso: isoDate(-10), fecha_caducidad: isoDate(18), cantidad_inicial: 20, cantidad_restante: 8, costo_unitario: 13.80, estatus: 'POR_VENCER' },
      { id_lote: 2, id_inventario: 3, id_producto: 2, id_almacen: 1, numero_lote: 'LOT-LEC-2026B', fecha_ingreso: isoDate(-1), fecha_caducidad: isoDate(45), cantidad_inicial: 15, cantidad_restante: 15, costo_unitario: 13.80, estatus: 'VIGENTE' },
      { id_lote: 3, id_inventario: 5, id_producto: 4, id_almacen: 1, numero_lote: 'LOT-REF-2026B', fecha_ingreso: isoDate(-5), fecha_caducidad: isoDate(120), cantidad_inicial: 36, cantidad_restante: 36, costo_unitario: 11.00, estatus: 'VIGENTE' },
    ],
    movimientos: [
      { id_movimiento: 1, id_inventario: 1, id_producto: 1, id_almacen: 1, id_usuario: 2, id_lote: null, tipo_movimiento: 'ENTRADA_STOCK', naturaleza: 'ENTRADA', cantidad: 50, stock_anterior: 0, stock_nuevo: 50, costo_unitario: 10.50, importe_total: 525, es_salida_kit: 0, motivo: 'Carga inicial arroz', fecha_movimiento: isoDateTime(-48) },
      { id_movimiento: 2, id_inventario: 1, id_producto: 1, id_almacen: 1, id_usuario: 3, id_lote: null, tipo_movimiento: 'SALIDA_VENTA', naturaleza: 'SALIDA', cantidad: 3, stock_anterior: 50, stock_nuevo: 47, costo_unitario: 10.50, importe_total: 31.50, es_salida_kit: 0, motivo: 'Venta mostrador V-000001', fecha_movimiento: isoDateTime(-3) },
      { id_movimiento: 3, id_inventario: 2, id_producto: 1, id_almacen: 2, id_usuario: 1, id_lote: null, tipo_movimiento: 'AJUSTE_ENTRADA', naturaleza: 'ENTRADA', cantidad: 5, stock_anterior: 75, stock_nuevo: 80, costo_unitario: 10.50, importe_total: 52.50, es_salida_kit: 0, motivo: 'Conteo físico inicial de bodega', fecha_movimiento: isoDateTime(-20) },
      { id_movimiento: 4, id_inventario: 3, id_producto: 2, id_almacen: 1, id_usuario: 2, id_lote: 1, tipo_movimiento: 'ENTRADA_STOCK', naturaleza: 'ENTRADA', cantidad: 20, stock_anterior: 0, stock_nuevo: 20, costo_unitario: 13.80, importe_total: 276, es_salida_kit: 0, motivo: 'Ingreso lote inicial', fecha_movimiento: isoDateTime(-30) },
      { id_movimiento: 5, id_inventario: 3, id_producto: 2, id_almacen: 1, id_usuario: 3, id_lote: 1, tipo_movimiento: 'SALIDA_VENTA', naturaleza: 'SALIDA', cantidad: 5, stock_anterior: 28, stock_nuevo: 23, costo_unitario: 13.80, importe_total: 69, es_salida_kit: 0, motivo: 'Venta V-000002 (PEPS)', fecha_movimiento: isoDateTime(-2) },
    ],
    ajustes: [
      { id_ajuste: 1, folio: 'AJ-2026-0001', fecha_ajuste: isoDateTime(-20), id_almacen: 2, id_producto: 1, tipo_ajuste: 'ENTRADA', existencia_anterior: 75, existencia_nueva: 80, usuario_admin: 'Administrador', motivo: 'Conteo físico inicial de bodega' },
    ],
    traspasos: [],
    alertas: [
      { id_alerta: 1, id_inventario: 3, id_lote: 1, tipo_alerta: 'PROXIMO_CADUCAR', mensaje: 'Lote LOT-LEC-2026A próximo a caducar en menos de 30 días.', atendida: 0, fecha_generacion: isoDateTime(-5), fecha_atencion: null },
      { id_alerta: 2, id_inventario: 3, id_lote: null, tipo_alerta: 'STOCK_MINIMO', mensaje: 'Leche Entera Pasteurizada 1 L por debajo del mínimo en Mostrador (23 / 25).', atendida: 0, fecha_generacion: isoDateTime(-2), fecha_atencion: null },
    ],
    ventas: [
      { id_venta: 1, folio: 'V-000001', fecha_hora: isoDateTime(-3), tipo_venta: 'CONTADO', estado: 'COMPLETADA', caja_numero: 'CAJA-01', total: 45, id_almacen: 1 },
      { id_venta: 2, folio: 'V-000002', fecha_hora: isoDateTime(-2), tipo_venta: 'CREDITO', estado: 'COMPLETADA', caja_numero: 'CAJA-01', total: 90, id_almacen: 1 },
      { id_venta: 3, folio: 'V-000003', fecha_hora: isoDateTime(-1), tipo_venta: 'CONTADO', estado: 'COMPLETADA', caja_numero: 'CAJA-01', total: 150, id_almacen: 1 },
      { id_venta: 4, folio: 'V-000004', fecha_hora: isoDateTime(-24), tipo_venta: 'CONTADO', estado: 'COMPLETADA', caja_numero: 'CAJA-02', total: 180, id_almacen: 1 },
      { id_venta: 5, folio: 'V-000005', fecha_hora: isoDateTime(-1), tipo_venta: 'CONTADO', estado: 'CANCELADA', caja_numero: 'CAJA-01', total: 300, id_almacen: 1 },
    ],
    detalle_ventas: [
      { id_detalle: 1, id_venta: 1, id_producto: 1, cantidad: 3, importe: 45 },
      { id_detalle: 2, id_venta: 2, id_producto: 2, cantidad: 5, importe: 90 },
      { id_detalle: 3, id_venta: 3, id_producto: 3, cantidad: 5, importe: 150 },
      { id_detalle: 4, id_venta: 4, id_producto: 4, cantidad: 12, importe: 180 },
      { id_detalle: 5, id_venta: 5, id_producto: 1, cantidad: 20, importe: 300 },
    ],
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore corrupted cache
  }
  const fresh = createInitialDb();
  saveDb(fresh);
  return fresh;
}

function saveDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
}

export function resetDemoData() {
  const fresh = createInitialDb();
  saveDb(fresh);
  return fresh;
}

function getUserFromToken(db) {
  const token = localStorage.getItem('abarrotec_token') || '';
  if (!token.startsWith('demo_')) return null;
  const uid = Number(token.split('_')[1]);
  return db.usuarios.find((u) => u.id_usuario === uid && u.activo) || null;
}

function requireUser(db, roles = null) {
  const u = getUserFromToken(db);
  if (!u) throw makeError('Sesión no iniciada o expirada.', 401);
  if (roles && !roles.includes(u.rol)) throw makeError(MSJ.msj10, 403);
  return u;
}

function nextId(db) {
  db.seq += 1;
  return db.seq;
}

function r2(v) {
  return Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;
}

function r3(v) {
  return Math.round((Number(v || 0) + Number.EPSILON) * 1000) / 1000;
}

function calcPrecioRedondeado(costo, gan, regla = 'SIN_REDONDEO') {
  const base = r2(Number(costo || 0) * (1 + Number(gan || 0) / 100));
  const ent = Math.floor(base);
  const frac = r2(base - ent);
  if (regla === '00') return frac === 0 ? ent : ent + 1;
  if (regla === '50') return frac === 0 ? ent : frac <= 0.5 ? r2(ent + 0.5) : ent + 1;
  if (regla === '90') return frac <= 0.9 ? r2(ent + 0.9) : r2(ent + 1.9);
  return base;
}

function syncLotesYAlertas(db) {
  const hoy = isoDate(0);
  const lim30 = isoDate(30);

  for (const l of db.lotes) {
    if (l.cantidad_restante <= 0) {
      l.estatus = 'AGOTADO';
      continue;
    }
    if (l.fecha_caducidad && l.fecha_caducidad <= hoy) {
      l.estatus = 'CADUCADO';
      if (!db.alertas.some((a) => a.tipo_alerta === 'LOTE_CADUCADO' && a.id_lote === l.id_lote)) {
        const p = db.productos.find((x) => x.id_producto === l.id_producto);
        db.alertas.unshift({
          id_alerta: nextId(db), id_inventario: l.id_inventario, id_lote: l.id_lote,
          tipo_alerta: 'LOTE_CADUCADO',
          mensaje: `Lote ${l.numero_lote} de ${p?.descripcion || ''} ha caducado.`,
          atendida: 0, fecha_generacion: isoDateTime(0), fecha_atencion: null,
        });
      }
    } else if (l.fecha_caducidad && l.fecha_caducidad <= lim30) {
      l.estatus = 'POR_VENCER';
      if (!db.alertas.some((a) => a.tipo_alerta === 'PROXIMO_CADUCAR' && a.id_lote === l.id_lote)) {
        const p = db.productos.find((x) => x.id_producto === l.id_producto);
        db.alertas.unshift({
          id_alerta: nextId(db), id_inventario: l.id_inventario, id_lote: l.id_lote,
          tipo_alerta: 'PROXIMO_CADUCAR',
          mensaje: `Lote ${l.numero_lote} (${p?.descripcion || ''}) próximo a caducar en menos de 30 días.`,
          atendida: 0, fecha_generacion: isoDateTime(0), fecha_atencion: null,
        });
      }
    } else {
      l.estatus = 'VIGENTE';
    }
  }

  for (const s of db.stock) {
    const p = db.productos.find((x) => x.id_producto === s.id_producto);
    if (!p || !p.activo || !p.usa_inventario) continue;
    const vig = stockVigenteEnAlmacen(db, s.id_producto, s.id_almacen);
    if (s.stock_minimo > 0 && vig <= s.stock_minimo) {
      if (!db.alertas.some((a) => !a.atendida && a.tipo_alerta === 'STOCK_MINIMO' && a.id_inventario === s.id_inventario)) {
        const alm = db.almacenes.find((a) => a.id_almacen === s.id_almacen);
        db.alertas.unshift({
          id_alerta: nextId(db), id_inventario: s.id_inventario, id_lote: null,
          tipo_alerta: 'STOCK_MINIMO',
          mensaje: `${p.descripcion} por debajo del mínimo en ${alm?.nombre || 'almacén'} (${vig} / ${s.stock_minimo}).`,
          atendida: 0, fecha_generacion: isoDateTime(0), fecha_atencion: null,
        });
      }
    }
  }
}

function stockVigenteEnAlmacen(db, idProd, idAlm) {
  const p = db.productos.find((x) => x.id_producto === idProd);
  const s = db.stock.find((x) => x.id_producto === idProd && x.id_almacen === idAlm);
  if (!p || !s || !p.usa_inventario) return 0;
  if (!p.maneja_lotes_caducidad) return r3(s.stock_actual);
  const hoy = isoDate(0);
  const sum = db.lotes
    .filter((l) => l.id_producto === idProd && l.id_almacen === idAlm && l.estatus !== 'CADUCADO' && (!l.fecha_caducidad || l.fecha_caducidad > hoy) && l.cantidad_restante > 0)
    .reduce((acc, l) => acc + Number(l.cantidad_restante), 0);
  return r3(sum);
}

function stockTotalProducto(db, p) {
  if (!p.usa_inventario) return 0;
  if (p.modalidad_venta === 'KIT') {
    const comps = db.componentes_kit.filter((c) => c.id_producto_padre === p.id_producto);
    if (!comps.length) return 0;
    let minArm = Infinity;
    for (const c of comps) {
      const disp = db.almacenes.reduce((acc, a) => acc + stockVigenteEnAlmacen(db, c.id_producto_componente, a.id_almacen), 0);
      minArm = Math.min(minArm, Math.floor(disp / Number(c.cantidad_componente)));
    }
    return Number.isFinite(minArm) ? Math.max(0, minArm) : 0;
  }
  return r3(db.almacenes.reduce((acc, a) => acc + stockVigenteEnAlmacen(db, p.id_producto, a.id_almacen), 0));
}

function principalCodigo(db, idProd) {
  return db.codigos_barras.find((c) => c.id_producto === idProd && c.es_principal && c.activo)?.codigo
    || db.productos.find((p) => p.id_producto === idProd)?.sku || '';
}

function mayoreoResumen(db, idProd) {
  const escs = db.escalas_mayoreo.filter((e) => e.id_producto === idProd).sort((a, b) => a.nivel - b.nivel);
  if (!escs.length) return '—';
  return escs.map((e) => `${e.cantidad_minima}+ → $${Number(e.precio_unitario).toFixed(2)}`).join(' · ');
}

function enrichProducto(db, p, includeCost = true) {
  const dep = db.departamentos.find((d) => d.id_departamento === p.id_departamento);
  const uni = db.unidades.find((u) => u.id_unidad === p.id_unidad_venta);
  const prov = db.proveedores.find((pr) => pr.id_proveedor === p.id_proveedor_principal);
  const stRows = db.stock.filter((s) => s.id_producto === p.id_producto);
  const stMin = stRows.reduce((a, b) => a + Number(b.stock_minimo || 0), 0);
  const stMax = stRows.reduce((a, b) => a + Number(b.stock_maximo || 0), 0);
  const total = stockTotalProducto(db, p);

  const out = {
    id_producto: p.id_producto,
    sku: p.sku,
    codigo_barras_principal: principalCodigo(db, p.id_producto),
    descripcion: p.descripcion,
    nombre_corto_ticket: p.nombre_corto_ticket,
    modalidad_venta: p.modalidad_venta,
    id_unidad_venta: p.id_unidad_venta,
    unidad_venta: uni?.codigo || 'PZA',
    id_departamento: p.id_departamento,
    departamento: dep?.nombre || '- Sin Departamento -',
    id_proveedor_principal: p.id_proveedor_principal,
    proveedor: prov?.nombre_comercial || null,
    id_impuesto: p.id_impuesto,
    regla_redondeo: p.regla_redondeo,
    precio_venta: p.precio_venta,
    mayoreo_resumen: mayoreoResumen(db, p.id_producto),
    usa_inventario: p.usa_inventario,
    maneja_lotes_caducidad: p.maneja_lotes_caducidad,
    dias_alerta_caducidad: p.dias_alerta_caducidad,
    disponible_venta: p.disponible_venta,
    requiere_mayoria_edad: p.requiere_mayoria_edad,
    activo: p.activo,
    stock_total: total,
    stock_armable_kit: p.modalidad_venta === 'KIT' ? total : null,
    stock_minimo: stMin,
    stock_maximo: stMax,
  };
  if (includeCost) {
    out.precio_costo = p.precio_costo;
    out.porcentaje_ganancia = p.porcentaje_ganancia;
  }
  return out;
}

function gen290(db) {
  for (let i = 0; i < 30; i += 1) {
    const rand = String(Math.floor(100000000 + Math.random() * 899999999));
    const base = '290' + rand;
    let sum = 0;
    for (let k = 0; k < 12; k += 1) sum += Number(base[k]) * (k % 2 === 0 ? 1 : 3);
    const dv = (10 - (sum % 10)) % 10;
    const code = base + dv;
    if (!db.codigos_barras.some((c) => c.codigo === code)) return code;
  }
  return '290' + String(Date.now()).slice(-10);
}

function checkPin(db, pinRaw) {
  const pin = String(pinRaw || '').trim();
  if (!pin) return null;
  return db.usuarios.find((u) => u.rol === 'ADMINISTRADOR' && u.pin === pin) || null;
}

function wildcardMatch(text, pattern) {
  const raw = String(pattern || '').trim().toLowerCase();
  if (!raw) return true;
  if (!raw.includes('%')) return String(text || '').toLowerCase().includes(raw);
  const rx = new RegExp('^' + raw.split('%').map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$', 'i');
  return rx.test(String(text || ''));
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  return { filename, url };
}

function exportSpreadsheet(columns, rows, filename, formato = 'xlsx') {
  const data = [columns.map((c) => c.header)].concat(
    rows.map((r) => columns.map((c) => r[c.key] ?? ''))
  );
  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Datos');
  if (String(formato).toLowerCase() === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    return triggerBlobDownload(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }), filename.replace(/\.xlsx$/i, '.csv'));
  }
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return triggerBlobDownload(
    new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`
  );
}

function renderBarcodeDataUrl(code) {
  const canvas = document.createElement('canvas');
  const isEan = /^\d{13}$/.test(code);
  try {
    JsBarcode(canvas, String(code), {
      format: isEan ? 'EAN13' : 'CODE128',
      width: 2,
      height: 44,
      displayValue: true,
      fontSize: 12,
      margin: 4,
    });
  } catch {
    JsBarcode(canvas, String(code), { format: 'CODE128', width: 2, height: 44, displayValue: true, fontSize: 12, margin: 4 });
  }
  return canvas.toDataURL('image/png');
}

function buildLabelsPdf(items, formato = 'ADHESIVA_58', incluirPrecio = true, incluirUnidad = true) {
  const wMm = formato === 'ADHESIVA_80' ? 80 : formato === 'CENEFA' ? 105 : 58;
  const hMm = formato === 'ADHESIVA_80' ? 48 : formato === 'CENEFA' ? 38 : 40;
  const doc = new jsPDF({ unit: 'mm', format: [wMm, hMm], orientation: wMm >= hMm ? 'landscape' : 'landscape' });

  let first = true;
  for (const it of items) {
    const copies = Math.max(1, Math.floor(Number(it.copias || 1)));
    const imgUrl = renderBarcodeDataUrl(it.codigo);
    for (let i = 0; i < copies; i += 1) {
      if (!first) doc.addPage([wMm, hMm], wMm >= hMm ? 'landscape' : 'landscape');
      first = false;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(formato === 'ADHESIVA_58' ? 8.5 : 10);
      doc.text(String(it.descripcion).slice(0, 34), 4, 7);
      if (incluirPrecio) {
        doc.setFontSize(formato === 'CENEFA' ? 15 : 13);
        doc.setTextColor(94, 53, 177);
        doc.text(`$${Number(it.precio_venta).toFixed(2)}${incluirUnidad ? ` / ${it.unidad_venta}` : ''}`, 4, 15);
        doc.setTextColor(0, 0, 0);
      }
      doc.addImage(imgUrl, 'PNG', 4, 17, wMm - 8, hMm - 20);
    }
  }
  return triggerBlobDownload(doc.output('blob'), `etiquetas_${String(formato).toLowerCase()}.pdf`);
}

function buildPriceListPdf(items, agruparDepto) {
  const doc = new jsPDF({ unit: 'mm', format: 'letter' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(94, 53, 177);
  doc.text('Abarrotec · Lista comercial de precios al público', 14, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text(`Emitido: ${new Date().toLocaleDateString('es-MX')} (Precios públicos vigentes)`, 14, 22);
  doc.setTextColor(0, 0, 0);

  let y = 30;
  let lastDep = '';
  doc.setFontSize(9);
  for (const p of items) {
    if (y > 260) { doc.addPage(); y = 18; }
    if (agruparDepto && p.departamento !== lastDep) {
      lastDep = p.departamento;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(94, 53, 177);
      doc.text(lastDep, 14, y);
      y += 6;
      doc.setTextColor(0, 0, 0);
    }
    doc.setFont('helvetica', 'bold');
    doc.text(`${p.codigo_barras_principal}  ${p.descripcion}`, 14, y);
    doc.text(`$${Number(p.precio_venta).toFixed(2)}`, 185, y, { align: 'right' });
    y += 4.5;
    if (p.mayoreo_texto || p.promocion_texto) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(90, 90, 90);
      doc.text([p.mayoreo_texto, p.promocion_texto].filter(Boolean).join(' | '), 18, y);
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(9);
      y += 4.5;
    }
  }
  return triggerBlobDownload(doc.output('blob'), 'lista_comercial_precios.pdf');
}

function descontarPeps(db, { idProducto, idAlmacen, cantidad, idUsuario, tipoMovimiento, motivo, isKit = false }) {
  const prod = db.productos.find((p) => p.id_producto === idProducto);
  if (!prod) throw makeError('Producto no encontrado.', 404);
  if (!prod.usa_inventario) throw makeError(MSJ.msj7, 409);

  const st = db.stock.find((s) => s.id_producto === idProducto && s.id_almacen === idAlmacen);
  if (!st) throw makeError(MSJ.msj3, 409);

  const vig = stockVigenteEnAlmacen(db, idProducto, idAlmacen);
  if (vig < cantidad) {
    const tieneCad = db.lotes.some((l) => l.id_producto === idProducto && l.id_almacen === idAlmacen && l.estatus === 'CADUCADO' && l.cantidad_restante > 0);
    throw makeError(prod.maneja_lotes_caducidad && tieneCad && vig === 0 ? MSJ.msj6 : MSJ.msj3, 409);
  }

  let ant = Number(st.stock_actual);
  if (prod.maneja_lotes_caducidad) {
    let rem = cantidad;
    const lotes = db.lotes
      .filter((l) => l.id_producto === idProducto && l.id_almacen === idAlmacen && l.estatus !== 'CADUCADO' && l.cantidad_restante > 0)
      .sort((a, b) => String(a.fecha_caducidad).localeCompare(String(b.fecha_caducidad)));
    for (const l of lotes) {
      if (rem <= 0) break;
      const take = Math.min(rem, Number(l.cantidad_restante));
      l.cantidad_restante = r3(Number(l.cantidad_restante) - take);
      if (l.cantidad_restante <= 0) l.estatus = 'AGOTADO';
      rem = r3(rem - take);
      const nvo = r3(ant - take);
      db.movimientos.unshift({
        id_movimiento: nextId(db), id_inventario: st.id_inventario, id_producto: idProducto, id_almacen: idAlmacen,
        id_usuario: idUsuario, id_lote: l.id_lote, tipo_movimiento: tipoMovimiento, naturaleza: 'SALIDA',
        cantidad: take, stock_anterior: ant, stock_nuevo: nvo, costo_unitario: l.costo_unitario,
        importe_total: r2(take * l.costo_unitario), es_salida_kit: isKit ? 1 : 0, motivo, fecha_movimiento: isoDateTime(0),
      });
      ant = nvo;
    }
    st.stock_actual = ant;
  } else {
    const nvo = r3(ant - cantidad);
    st.stock_actual = nvo;
    db.movimientos.unshift({
      id_movimiento: nextId(db), id_inventario: st.id_inventario, id_producto: idProducto, id_almacen: idAlmacen,
      id_usuario: idUsuario, id_lote: null, tipo_movimiento: tipoMovimiento, naturaleza: 'SALIDA',
      cantidad, stock_anterior: ant, stock_nuevo: nvo, costo_unitario: st.costo_promedio,
      importe_total: r2(cantidad * st.costo_promedio), es_salida_kit: isKit ? 1 : 0, motivo, fecha_movimiento: isoDateTime(0),
    });
  }
}

export async function demoRequest(rawPath, options = {}) {
  const db = loadDb();
  syncLotesYAlertas(db);
  const method = String(options.method || 'GET').toUpperCase();
  const [pathname, qs = ''] = rawPath.split('?');
  const params = new URLSearchParams(qs);
  const body = options.body instanceof FormData ? options.body : options.body ? JSON.parse(options.body) : {};

  if (pathname === '/health') {
    return { ok: true, mysql_version: 'Demo Local', db: 'abarrotec_pos (en navegador)' };
  }

  if (pathname === '/auth/login' && method === 'POST') {
    const u = db.usuarios.find((x) => x.username === String(body.username || '').trim() && x.password === String(body.password || ''));
    if (!u) throw makeError('Usuario o contraseña incorrectos.', 401);
    const token = `demo_${u.id_usuario}_${Date.now()}`;
    return { token, user: { id_usuario: u.id_usuario, nombre_completo: u.nombre_completo, username: u.username, rol: u.rol } };
  }

  if (pathname === '/auth/me') {
    const u = requireUser(db);
    return { user: { id_usuario: u.id_usuario, nombre_completo: u.nombre_completo, username: u.username, rol: u.rol } };
  }

  if (pathname === '/auth/verificar-pin' && method === 'POST') {
    requireUser(db);
    const admin = checkPin(db, body.pin);
    if (!admin) throw makeError('PIN de Administrador incorrecto.', 403);
    return { ok: true, id_usuario: admin.id_usuario };
  }

  const user = requireUser(db);
  const isPrivileged = user.rol === 'ADMINISTRADOR' || user.rol === 'EMPLEADO_CONFIANZA';

  if (pathname === '/catalogos') {
    return {
      departamentos: db.departamentos.filter((d) => d.activo),
      unidades: db.unidades,
      impuestos: db.impuestos,
      proveedores: db.proveedores,
      almacenes: db.almacenes,
      cajas: db.cajas,
    };
  }

  // -------- PRODUCTOS --------
  if (pathname === '/productos/similares') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const q = (params.get('q') || '').trim().toLowerCase();
    const exclude = Number(params.get('exclude_id') || 0);
    const token = q.split(/\s+/)[0] || '';
    const similares = token.length >= 3
      ? db.productos.filter((p) => p.activo && p.id_producto !== exclude && p.descripcion.toLowerCase().includes(token)).slice(0, 5)
      : [];
    return { similares, mensaje: similares.length ? MSJ.msj16 : '' };
  }

  if (pathname === '/productos/generar-codigo-290') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    return { codigo: gen290(db) };
  }

  if (pathname.startsWith('/productos/catalogo-externo/')) {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const code = decodeURIComponent(pathname.split('/').pop());
    const found = CATALOGO_EXTERNO[code];
    return found ? { encontrado: true, ...found } : { encontrado: false };
  }

  if (pathname === '/productos/historial-tarifas') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const idProd = Number(params.get('id_producto') || 0);
    return db.historial_tarifas
      .filter((h) => !idProd || h.id_producto === idProd)
      .map((h) => ({
        ...h,
        id_historial_precio: h.id_historial_precio ?? h.id_historial,
        fecha_cambio: h.fecha_cambio || h.fecha_registro,
        costo_anterior: h.costo_anterior ?? h.precio_costo_anterior ?? 0,
        costo_nuevo: h.costo_nuevo ?? h.precio_costo_nuevo ?? 0,
        precio_anterior: h.precio_anterior ?? h.precio_venta_anterior ?? 0,
        precio_nuevo: h.precio_nuevo ?? h.precio_venta_nuevo ?? 0,
        responsable: h.responsable || h.usuario || 'Administrador',
      }));
  }

  if (pathname === '/productos/historial-ventas') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const fIni = params.get('fecha_inicio') || '';
    const fFin = params.get('fecha_fin') || '';
    if (fIni && fFin && fIni > fFin) throw makeError(MSJ.msj19, 400);
    const caja = params.get('caja') || 'TODAS';
    const idDep = Number(params.get('id_departamento') || 0);

    const map = new Map();
    for (const det of db.detalle_ventas) {
      const v = db.ventas.find((x) => x.id_venta === det.id_venta);
      if (!v || v.estado !== 'COMPLETADA') continue;
      const vf = v.fecha_hora.slice(0, 10);
      if (fIni && vf < fIni) continue;
      if (fFin && vf > fFin) continue;
      if (caja !== 'TODAS' && v.caja_numero !== caja) continue;
      const p = db.productos.find((x) => x.id_producto === det.id_producto);
      if (!p || (idDep && p.id_departamento !== idDep)) continue;
      const cur = map.get(p.id_producto) || {
        id_producto: p.id_producto,
        codigo: principalCodigo(db, p.id_producto),
        descripcion: p.descripcion,
        departamento: db.departamentos.find((d) => d.id_departamento === p.id_departamento)?.nombre || '',
        cantidad_vendida: 0,
        precio_venta: p.precio_venta,
        importe_total: 0,
      };
      cur.cantidad_vendida = r3(cur.cantidad_vendida + Number(det.cantidad));
      cur.importe_total = r2(cur.importe_total + Number(det.importe));
      map.set(p.id_producto, cur);
    }
    const items = Array.from(map.values()).sort((a, b) => b.cantidad_vendida - a.cantidad_vendida);
    const totalUnidades = r3(items.reduce((a, b) => a + b.cantidad_vendida, 0));
    const totalVendido = r2(items.reduce((a, b) => a + b.importe_total, 0));
    return { items, total_unidades: totalUnidades, total_vendido: totalVendido, mensaje: items.length ? '' : MSJ.msj9 };
  }

  if (pathname === '/productos/lista-precios') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const idDep = Number(params.get('id_departamento') || 0);
    const items = db.productos
      .filter((p) => p.activo && p.disponible_venta && (!idDep || p.id_departamento === idDep))
      .map((p) => {
        const pr = db.promociones.find((x) => x.activa && x.id_producto === p.id_producto);
        const uni = db.unidades.find((u) => u.id_unidad === p.id_unidad_venta)?.codigo || 'PZA';
        return {
          id_producto: p.id_producto,
          codigo_barras_principal: principalCodigo(db, p.id_producto),
          descripcion: p.descripcion,
          departamento: db.departamentos.find((d) => d.id_departamento === p.id_departamento)?.nombre || '',
          unidad_venta: uni,
          modalidad_venta: p.modalidad_venta,
          precio_venta: p.precio_venta,
          mayoreo_texto: mayoreoResumen(db, p.id_producto) === '—' ? '' : mayoreoResumen(db, p.id_producto),
          promocion_texto: pr ? `${pr.nombre_promocion} ($${Number(pr.precio_promocional).toFixed(2)})` : '',
        };
      });
    return { items, mensaje: items.length ? '' : MSJ.msj9 };
  }

  if (pathname === '/productos/actualizacion-masiva/preview' && method === 'POST') {
    requireUser(db, ['ADMINISTRADOR']);
    const motivo = String(body.motivo || '').trim();
    const val = Number(body.valor);
    if (!motivo || !Number.isFinite(val)) throw makeError(MSJ.msj2, 400);
    const idCrit = Number(body.id_criterio);
    const prods = db.productos.filter((p) => p.activo && (body.criterio === 'PROVEEDOR' ? p.id_proveedor_principal === idCrit : p.id_departamento === idCrit));
    const items = prods.map((p) => {
      const mult = body.tipo_ajuste === 'INCREMENTO_PCT' ? (1 + val / 100) : 1;
      const add = body.tipo_ajuste === 'INCREMENTO_PCT' ? 0 : val;
      const costoNvo = body.campo === 'COSTO_Y_VENTA' ? Math.max(0, r2(p.precio_costo * mult + add)) : p.precio_costo;
      let ventaNva = body.campo === 'COSTO_Y_VENTA'
        ? calcPrecioRedondeado(costoNvo, p.porcentaje_ganancia, body.aplicar_redondeo ? p.regla_redondeo : 'SIN_REDONDEO')
        : Math.max(0, body.aplicar_redondeo ? calcPrecioRedondeado(p.precio_venta * mult + add, 0, p.regla_redondeo) : r2(p.precio_venta * mult + add));
      const bajo = ventaNva < costoNvo;
      const marg = costoNvo > 0 ? r2(((ventaNva - costoNvo) / costoNvo) * 100) : 0;
      return {
        id_producto: p.id_producto, sku: p.sku, descripcion: p.descripcion,
        costo_anterior: p.precio_costo, costo_nuevo: costoNvo,
        precio_anterior: p.precio_venta, precio_nuevo: ventaNva,
        margen_resultante: marg, bajo_costo: bajo,
      };
    });
    const reqPin = items.some((i) => i.bajo_costo);
    return { items, requiere_pin: reqPin, mensaje: reqPin ? MSJ.msj15 : '' };
  }

  if (pathname === '/productos/actualizacion-masiva/aplicar' && method === 'POST') {
    requireUser(db, ['ADMINISTRADOR']);
    const motivo = String(body.motivo || '').trim();
    if (!motivo) throw makeError(MSJ.msj2, 400);
    const prev = await demoRequest('/productos/actualizacion-masiva/preview', { method: 'POST', body: JSON.stringify(body) });
    if (prev.requiere_pin) {
      const adm = checkPin(db, body.pin_admin);
      if (!adm) throw makeError(MSJ.msj15, 403, 'PIN_REQUERIDO');
    }
    for (const it of prev.items) {
      const p = db.productos.find((x) => x.id_producto === it.id_producto);
      if (!p) continue;
      db.historial_tarifas.unshift({
        id_historial: nextId(db), id_producto: p.id_producto, sku: p.sku, producto: p.descripcion,
        origen_cambio: 'ACTUALIZACION_MASIVA', precio_costo_anterior: p.precio_costo, precio_costo_nuevo: it.costo_nuevo,
        precio_venta_anterior: p.precio_venta, precio_venta_nuevo: it.precio_nuevo,
        motivo, usuario: user.nombre_completo, autorizador: prev.requiere_pin ? 'Administrador' : null, fecha_registro: isoDateTime(0),
      });
      p.precio_costo = it.costo_nuevo;
      p.precio_venta = it.precio_nuevo;
      p.porcentaje_ganancia = it.margen_resultante;
    }
    saveDb(db);
    return { actualizados: prev.items.length, mensaje: MSJ.msj12 };
  }

  if (pathname === '/productos/importar/prevalidar' && method === 'POST') {
    requireUser(db, ['ADMINISTRADOR']);
    const t0 = Date.now();
    const file = body instanceof FormData ? body.get('archivo') : null;
    const modo = body instanceof FormData ? String(body.get('modo') || 'ACTUALIZAR_Y_AGREGAR') : 'ACTUALIZAR_Y_AGREGAR';
    if (!file || !/\.(xlsx|xls|csv)$/i.test(file.name || '')) throw makeError(MSJ.msj19, 400);

    const buf = await file.arrayBuffer();
    let wb;
    try {
      wb = XLSX.read(buf, { type: 'array' });
    } catch {
      throw makeError(MSJ.msj19, 400);
    }
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });
    if (!rows.length || !('codigo_barras' in rows[0]) || !('descripcion' in rows[0])) {
      throw makeError(MSJ.msj19, 400);
    }

    const seen = new Set();
    let validas = 0;
    let conError = 0;
    let reqPin = false;
    const filas = rows.slice(0, 5000).map((r, idx) => {
      const code = String(r.codigo_barras || '').trim();
      const desc = String(r.descripcion || '').trim();
      const depNombre = String(r.departamento || '- Sin Departamento -').trim().toLowerCase();
      const dep = db.departamentos.find((d) => d.nombre.toLowerCase() === depNombre || d.codigo.toLowerCase() === depNombre);
      const costo = Number(r.precio_costo || 0);
      const venta = Number(r.precio_venta || 0);
      const existing = db.codigos_barras.find((c) => c.codigo === code && c.activo);

      let ok = true;
      let mensaje = 'Válida';
      const accion = existing ? 'ACTUALIZAR' : 'AGREGAR';
      if (!code || !desc || costo < 0 || venta < 0) {
        ok = false; mensaje = MSJ.msj2;
      } else if (!dep) {
        ok = false; mensaje = MSJ.msj14;
      } else if (seen.has(code) || (existing && modo === 'SOLO_AGREGAR')) {
        ok = false; mensaje = MSJ.msj13;
      }
      seen.add(code);
      const bajo = venta < costo;
      if (ok && bajo) { reqPin = true; mensaje = MSJ.msj15; }
      if (ok) validas += 1; else conError += 1;

      return {
        fila: idx + 2, accion, codigo_barras: code, sku: String(r.sku || code), descripcion: desc,
        departamento: dep?.nombre || String(r.departamento || ''), id_departamento: dep?.id_departamento || 1,
        modalidad_venta: String(r.modalidad_venta || 'UNIDAD').toUpperCase(),
        precio_costo: costo, precio_venta: venta,
        usa_inventario: Number(r.usa_inventario ?? 1) ? 1 : 0,
        stock_inicial: Number(r.stock_inicial || 0), stock_minimo: Number(r.stock_minimo || 5),
        bajo_costo: bajo, ok, mensaje,
      };
    });
    return { validas, con_error: conError, requiere_pin: reqPin, modo, tiempo_ms: Math.max(8, Date.now() - t0), filas };
  }

  if (pathname === '/productos/importar/confirmar' && method === 'POST') {
    requireUser(db, ['ADMINISTRADOR']);
    const filasValidas = (body.filas || []).filter((f) => f.ok);
    if (!filasValidas.length) throw makeError(MSJ.msj2, 400);
    if (filasValidas.some((f) => f.bajo_costo) && !checkPin(db, body.pin_admin)) {
      throw makeError(MSJ.msj15, 403, 'PIN_REQUERIDO');
    }
    let creados = 0;
    let actualizados = 0;
    for (const f of filasValidas) {
      const cb = db.codigos_barras.find((c) => c.codigo === f.codigo_barras && c.activo);
      if (cb) {
        const p = db.productos.find((x) => x.id_producto === cb.id_producto);
        if (p) {
          p.descripcion = f.descripcion;
          p.precio_costo = f.precio_costo;
          p.precio_venta = f.precio_venta;
          actualizados += 1;
        }
      } else {
        const idProd = nextId(db);
        db.productos.push({
          id_producto: idProd, sku: f.sku || `SKU-${idProd}`, descripcion: f.descripcion, nombre_corto_ticket: f.descripcion.slice(0, 40),
          modalidad_venta: f.modalidad_venta || 'UNIDAD', id_unidad_venta: 1, id_departamento: f.id_departamento || 1,
          id_proveedor_principal: null, id_impuesto: 1, precio_costo: f.precio_costo, porcentaje_ganancia: 20, regla_redondeo: '00',
          precio_venta: f.precio_venta, usa_inventario: f.usa_inventario, maneja_lotes_caducidad: 0, dias_alerta_caducidad: 30,
          disponible_venta: 1, requiere_mayoria_edad: 0, activo: 1,
        });
        db.codigos_barras.push({ id_codigo: nextId(db), id_producto: idProd, codigo: f.codigo_barras, tipo: 'EAN13', factor_conversion: 1, es_principal: 1, activo: 1 });
        if (f.usa_inventario) {
          const idInv = nextId(db);
          db.stock.push({ id_inventario: idInv, id_producto: idProd, id_almacen: 1, stock_actual: f.stock_inicial || 0, stock_minimo: f.stock_minimo || 5, stock_maximo: 50, costo_promedio: f.precio_costo });
        }
        creados += 1;
      }
    }
    saveDb(db);
    return { ok: true, creados, actualizados, mensaje: `${MSJ.msj18} (${creados} creados, ${actualizados} actualizados)` };
  }

  if (pathname === '/productos' && method === 'GET') {
    const q = params.get('q') || '';
    const idDep = Number(params.get('id_departamento') || 0);
    const idProv = Number(params.get('id_proveedor') || 0);
    const estado = params.get('estado') || 'ACTIVOS';
    const filtered = db.productos.filter((p) => {
      if (estado === 'ACTIVOS' && !p.activo) return false;
      if (estado === 'INACTIVOS' && p.activo) return false;
      if (idDep && p.id_departamento !== idDep) return false;
      if (idProv && p.id_proveedor_principal !== idProv) return false;
      if (q) {
        const codes = db.codigos_barras.filter((c) => c.id_producto === p.id_producto).map((c) => c.codigo);
        if (!wildcardMatch(p.descripcion, q) && !wildcardMatch(p.sku, q) && !codes.some((c) => wildcardMatch(c, q))) return false;
      }
      return true;
    }).map((p) => enrichProducto(db, p, isPrivileged));

    if (params.get('paginado') === '1') {
      const page = Math.max(1, Number(params.get('page') || 1));
      const limit = Math.max(1, Number(params.get('limit') || 20));
      return {
        items: filtered.slice((page - 1) * limit, page * limit),
        total: filtered.length,
        page,
        total_paginas: Math.max(1, Math.ceil(filtered.length / limit)),
        mensaje: filtered.length ? '' : MSJ.msj9,
      };
    }
    return filtered;
  }

  if (pathname.match(/^\/productos\/\d+$/) && method === 'GET') {
    const id = Number(pathname.split('/').pop());
    const p = db.productos.find((x) => x.id_producto === id);
    if (!p) throw makeError('Producto no encontrado.', 404);
    const out = enrichProducto(db, p, isPrivileged);
    out.codigos_barras = db.codigos_barras.filter((c) => c.id_producto === id && c.activo);
    out.escalas_mayoreo = db.escalas_mayoreo.filter((e) => e.id_producto === id);
    out.componentes_kit = db.componentes_kit.filter((k) => k.id_producto_padre === id);
    out.stock_por_almacen = db.stock.filter((s) => s.id_producto === id);
    return out;
  }

  if (pathname === '/productos' && method === 'POST') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const code = String(body.codigo_barras_principal || '').trim();
    const desc = String(body.descripcion || '').trim();
    const idDep = Number(body.id_departamento || 1);
    const costo = Number(body.precio_costo);
    const venta = Number(body.precio_venta);
    if (!code || !desc || !(costo >= 0) || !(venta >= 0)) throw makeError(MSJ.msj2, 400);
    if (!db.departamentos.some((d) => d.id_departamento === idDep && d.activo)) throw makeError(MSJ.msj14, 400);

    const dup = db.codigos_barras.some((c) => c.activo && c.codigo === code)
      || (body.codigos_alternos || []).some((a) => db.codigos_barras.some((c) => c.activo && c.codigo === String(a.codigo || '').trim()));
    if (dup) throw makeError(MSJ.msj13, 409);

    const bajo = venta < costo || (body.escalas_mayoreo || []).some((e) => Number(e.precio_unitario) < costo);
    if (bajo && !checkPin(db, body.pin_admin)) throw makeError(MSJ.msj15, 403, 'PIN_REQUERIDO');

    const idProd = nextId(db);
    const sku = String(body.sku || code).trim().toUpperCase();
    const usaInv = body.modalidad_venta === 'SERVICIO' ? 0 : body.usa_inventario ? 1 : 0;
    const manejaLotes = usaInv && body.maneja_lotes_caducidad ? 1 : 0;

    db.productos.push({
      id_producto: idProd, sku, descripcion: desc, nombre_corto_ticket: body.nombre_corto_ticket || desc.slice(0, 40),
      modalidad_venta: body.modalidad_venta || 'UNIDAD', id_unidad_venta: Number(body.id_unidad_venta || 1),
      id_departamento: idDep, id_proveedor_principal: body.id_proveedor_principal ? Number(body.id_proveedor_principal) : null,
      id_impuesto: Number(body.id_impuesto || 1), precio_costo: costo, porcentaje_ganancia: Number(body.porcentaje_ganancia || 20),
      regla_redondeo: body.regla_redondeo || 'SIN_REDONDEO', precio_venta: venta,
      usa_inventario: usaInv, maneja_lotes_caducidad: manejaLotes, dias_alerta_caducidad: Number(body.dias_alerta_caducidad || 30),
      disponible_venta: body.disponible_venta === false ? 0 : 1, requiere_mayoria_edad: body.requiere_mayoria_edad ? 1 : 0, activo: 1,
    });
    db.codigos_barras.push({ id_codigo: nextId(db), id_producto: idProd, codigo: code, tipo: code.startsWith('290') ? 'INTERNO_290' : 'EAN13', factor_conversion: 1, es_principal: 1, activo: 1 });
    for (const alt of body.codigos_alternos || []) {
      if (alt.codigo) db.codigos_barras.push({ id_codigo: nextId(db), id_producto: idProd, codigo: String(alt.codigo).trim(), tipo: 'ALTERNO', factor_conversion: Number(alt.factor_conversion || 1), es_principal: 0, activo: 1 });
    }
    (body.escalas_mayoreo || []).slice(0, 3).forEach((esc, idx) => {
      db.escalas_mayoreo.push({ id_escala: nextId(db), id_producto: idProd, nivel: idx + 1, cantidad_minima: Number(esc.cantidad_minima), cantidad_maxima: esc.cantidad_maxima ? Number(esc.cantidad_maxima) : null, precio_unitario: Number(esc.precio_unitario) });
    });
    if (body.modalidad_venta === 'KIT') {
      for (const k of body.componentes_kit || []) {
        db.componentes_kit.push({ id_componente: nextId(db), id_producto_padre: idProd, id_producto_componente: Number(k.id_producto_componente), cantidad_componente: Number(k.cantidad_componente || 1) });
      }
    }
    db.historial_tarifas.unshift({
      id_historial: nextId(db), id_producto: idProd, sku, producto: desc, origen_cambio: 'ALTA',
      precio_costo_anterior: 0, precio_costo_nuevo: costo, precio_venta_anterior: 0, precio_venta_nuevo: venta,
      motivo: 'Alta en catálogo', usuario: user.nombre_completo, autorizador: bajo ? 'Administrador' : null, fecha_registro: isoDateTime(0),
    });

    if (usaInv) {
      const idInv = nextId(db);
      const sIni = Number(body.stock_inicial || 0);
      db.stock.push({ id_inventario: idInv, id_producto: idProd, id_almacen: 1, stock_actual: sIni, stock_minimo: Number(body.stock_minimo || 0), stock_maximo: Number(body.stock_maximo || 0), costo_promedio: costo });
      if (sIni > 0) {
        if (manejaLotes) {
          db.lotes.unshift({ id_lote: nextId(db), id_inventario: idInv, id_producto: idProd, id_almacen: 1, numero_lote: `LOT-${idProd}-INI`, fecha_ingreso: isoDate(0), fecha_caducidad: isoDate(90), cantidad_inicial: sIni, cantidad_restante: sIni, costo_unitario: costo, estatus: 'VIGENTE' });
        }
        db.movimientos.unshift({ id_movimiento: nextId(db), id_inventario: idInv, id_producto: idProd, id_almacen: 1, id_usuario: user.id_usuario, id_lote: null, tipo_movimiento: 'ENTRADA_STOCK', naturaleza: 'ENTRADA', cantidad: sIni, stock_anterior: 0, stock_nuevo: sIni, costo_unitario: costo, importe_total: r2(sIni * costo), es_salida_kit: 0, motivo: 'Stock inicial alta de catálogo', fecha_movimiento: isoDateTime(0) });
      }
    }
    saveDb(db);
    return { id_producto: idProd, mensaje: MSJ.msj11 };
  }

  if (pathname.match(/^\/productos\/\d+$/) && method === 'PUT') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const id = Number(pathname.split('/').pop());
    const p = db.productos.find((x) => x.id_producto === id);
    if (!p) throw makeError('Producto no encontrado.', 404);
    const motivo = String(body.motivo || '').trim();
    if (!motivo || !String(body.descripcion || '').trim()) throw makeError(MSJ.msj2, 400);

    const costo = Number(body.precio_costo);
    const venta = Number(body.precio_venta);
    const bajo = venta < costo || (body.escalas_mayoreo || []).some((e) => Number(e.precio_unitario) < costo);
    if (bajo && !checkPin(db, body.pin_admin)) throw makeError(MSJ.msj15, 403, 'PIN_REQUERIDO');

    db.historial_tarifas.unshift({
      id_historial: nextId(db), id_producto: id, sku: p.sku, producto: body.descripcion, origen_cambio: 'EDICION',
      precio_costo_anterior: p.precio_costo, precio_costo_nuevo: costo, precio_venta_anterior: p.precio_venta, precio_venta_nuevo: venta,
      motivo, usuario: user.nombre_completo, autorizador: bajo ? 'Administrador' : null, fecha_registro: isoDateTime(0),
    });

    p.descripcion = String(body.descripcion).trim();
    p.id_departamento = Number(body.id_departamento || 1);
    p.modalidad_venta = body.modalidad_venta || p.modalidad_venta;
    p.precio_costo = costo;
    p.porcentaje_ganancia = Number(body.porcentaje_ganancia || p.porcentaje_ganancia);
    p.regla_redondeo = body.regla_redondeo || p.regla_redondeo;
    p.precio_venta = venta;
    p.activo = body.activo === false ? 0 : 1;
    p.disponible_venta = body.disponible_venta === false ? 0 : 1;

    saveDb(db);
    return { id_producto: id, mensaje: MSJ.msj12 };
  }

  if (pathname.match(/^\/productos\/\d+$/) && method === 'DELETE') {
    requireUser(db, ['ADMINISTRADOR']);
    const id = Number(pathname.split('/').pop());
    const p = db.productos.find((x) => x.id_producto === id);
    if (!p) throw makeError('Producto no encontrado.', 404);
    const modo = params.get('modo') || body.modo || 'ELIMINAR';
    const tieneHist = db.detalle_ventas.some((d) => d.id_producto === id) || db.movimientos.some((m) => m.id_producto === id);

    if (modo === 'ELIMINAR' && tieneHist) {
      throw makeError(MSJ.msj17, 409, 'TIENE_HISTORIAL');
    }
    if (tieneHist || modo === 'INACTIVAR') {
      p.activo = 0;
      p.disponible_venta = 0;
      saveDb(db);
      return { tipo_baja: 'LOGICA', mensaje: MSJ.msj18 };
    }
    db.productos = db.productos.filter((x) => x.id_producto !== id);
    db.codigos_barras = db.codigos_barras.filter((c) => c.id_producto !== id);
    db.stock = db.stock.filter((s) => s.id_producto !== id);
    saveDb(db);
    return { tipo_baja: 'FISICA', mensaje: MSJ.msj18 };
  }

  // -------- DEPARTAMENTOS --------
  if (pathname === '/departamentos' && method === 'GET') {
    requireUser(db, ['ADMINISTRADOR']);
    const q = (params.get('q') || '').trim().toLowerCase();
    const items = db.departamentos
      .filter((d) => d.activo && (!q || d.nombre.toLowerCase().includes(q) || d.codigo.toLowerCase().includes(q)))
      .map((d) => ({ ...d, total_productos: db.productos.filter((p) => p.activo && p.id_departamento === d.id_departamento).length }));
    return { items, mensaje: items.length ? '' : MSJ.msj9 };
  }

  if (pathname === '/departamentos' && method === 'POST') {
    requireUser(db, ['ADMINISTRADOR']);
    const nombre = String(body.nombre || '').trim();
    if (!nombre) throw makeError(MSJ.msj2, 400);
    const id = nextId(db);
    db.departamentos.push({
      id_departamento: id,
      codigo: (String(body.codigo || `DEP-${id}`).trim()).toUpperCase(),
      nombre,
      margen_utilidad_sugerido: Number(body.margen_utilidad_sugerido || 20),
      es_predeterminado: 0,
      activo: 1,
    });
    saveDb(db);
    return { id_departamento: id, mensaje: MSJ.msj18 };
  }

  if (pathname.match(/^\/departamentos\/\d+$/) && method === 'DELETE') {
    requireUser(db, ['ADMINISTRADOR']);
    const id = Number(pathname.split('/').pop());
    if (id === 1) throw makeError(MSJ.msj14, 409);
    let reas = 0;
    for (const p of db.productos) {
      if (p.id_departamento === id) { p.id_departamento = 1; reas += 1; }
    }
    db.departamentos = db.departamentos.filter((d) => d.id_departamento !== id);
    saveDb(db);
    return { eliminado: true, reasignados: reas, mensaje: MSJ.msj18 };
  }

  // -------- PROMOCIONES --------
  if (pathname === '/promociones' && method === 'GET') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    return db.promociones.filter((pr) => pr.activa).map((pr) => {
      const p = db.productos.find((x) => x.id_producto === pr.id_producto);
      return { ...pr, codigo_barras: principalCodigo(db, pr.id_producto), producto: p?.descripcion || '' };
    });
  }

  if (pathname === '/promociones' && method === 'POST') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const idProd = Number(body.id_producto);
    const p = db.productos.find((x) => x.id_producto === idProd);
    if (!p || !String(body.nombre_promocion || '').trim() || !(Number(body.precio_promocional) >= 0)) {
      throw makeError(MSJ.msj2, 400);
    }
    if (String(body.fecha_inicio) > String(body.fecha_fin)) throw makeError(MSJ.msj19, 400);
    const bajo = Number(body.precio_promocional) < Number(p.precio_costo);
    if (bajo && !checkPin(db, body.pin_admin)) throw makeError(MSJ.msj15, 403, 'PIN_REQUERIDO');

    const id = nextId(db);
    db.promociones.unshift({
      id_promocion: id, id_producto: idProd, nombre_promocion: String(body.nombre_promocion).trim(),
      cantidad_desde: Number(body.cantidad_desde || 1), cantidad_hasta: Number(body.cantidad_hasta || 10),
      precio_promocional: Number(body.precio_promocional), fecha_inicio: body.fecha_inicio, fecha_fin: body.fecha_fin,
      autorizada_bajo_costo: bajo ? 1 : 0, activa: 1,
    });
    saveDb(db);
    return { id_promocion: id, mensaje: MSJ.msj18 };
  }

  if (pathname.match(/^\/promociones\/\d+$/) && method === 'DELETE') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const id = Number(pathname.split('/').pop());
    db.promociones = db.promociones.filter((x) => x.id_promocion !== id);
    saveDb(db);
    return { ok: true, mensaje: MSJ.msj18 };
  }

  // -------- INVENTARIO --------
  if (pathname === '/inventario/resumen') {
    let valorInv = 0;
    const almMap = new Map(db.almacenes.map((a) => [a.id_almacen, { almacen: a.nombre, unidades: 0, valor: 0 }]));
    const depMap = new Map();
    for (const s of db.stock) {
      const p = db.productos.find((x) => x.id_producto === s.id_producto);
      if (!p || !p.activo || !p.usa_inventario) continue;
      const u = stockVigenteEnAlmacen(db, s.id_producto, s.id_almacen);
      const val = r2(u * Number(s.costo_promedio));
      valorInv = r2(valorInv + val);
      const aEntry = almMap.get(s.id_almacen);
      if (aEntry) { aEntry.unidades = r3(aEntry.unidades + u); aEntry.valor = r2(aEntry.valor + val); }
      const dName = db.departamentos.find((d) => d.id_departamento === p.id_departamento)?.nombre || '- Sin Departamento -';
      const dEntry = depMap.get(dName) || { departamento: dName, unidades: 0, valor: 0 };
      dEntry.unidades = r3(dEntry.unidades + u);
      dEntry.valor = r2(dEntry.valor + val);
      depMap.set(dName, dEntry);
    }
    const bajoMin = db.stock.filter((s) => s.stock_minimo > 0 && stockVigenteEnAlmacen(db, s.id_producto, s.id_almacen) <= s.stock_minimo).length;
    return {
      total_productos: db.productos.filter((p) => p.activo).length,
      valor_inventario: isPrivileged ? valorInv : undefined,
      bajo_minimo: bajoMin,
      alertas_pendientes: db.alertas.filter((a) => !a.atendida).length,
      lotes_por_vencer: db.lotes.filter((l) => l.estatus === 'POR_VENCER' && l.cantidad_restante > 0).length,
      por_almacen: Array.from(almMap.values()),
      por_departamento: Array.from(depMap.values()),
    };
  }

  if (pathname === '/inventario/almacenes') {
    return db.almacenes;
  }

  if (pathname === '/inventario/stock') {
    const idAlm = Number(params.get('id_almacen') || 0);
    return db.stock.filter((s) => !idAlm || s.id_almacen === idAlm).map((s) => {
      const p = db.productos.find((x) => x.id_producto === s.id_producto);
      const alm = db.almacenes.find((a) => a.id_almacen === s.id_almacen);
      const dep = db.departamentos.find((d) => d.id_departamento === p?.id_departamento);
      const vig = stockVigenteEnAlmacen(db, s.id_producto, s.id_almacen);
      const out = {
        id_inventario: s.id_inventario, id_producto: s.id_producto, id_almacen: s.id_almacen,
        sku: p?.sku || '', codigo_barras: principalCodigo(db, s.id_producto), producto: p?.descripcion || '',
        departamento: dep?.nombre || '', almacen: alm?.nombre || '',
        stock_actual: vig, stock_minimo: s.stock_minimo, stock_maximo: s.stock_maximo,
        bajo_minimo: s.stock_minimo > 0 && vig <= s.stock_minimo,
      };
      if (isPrivileged) out.costo_promedio = s.costo_promedio;
      return out;
    });
  }

  if (pathname === '/inventario/lotes') {
    return db.lotes.map((l) => {
      const p = db.productos.find((x) => x.id_producto === l.id_producto);
      const alm = db.almacenes.find((a) => a.id_almacen === l.id_almacen);
      const out = { ...l, sku: p?.sku || '', producto: p?.descripcion || '', almacen: alm?.nombre || '' };
      if (!isPrivileged) delete out.costo_unitario;
      return out;
    });
  }

  if (pathname === '/inventario/entradas' && method === 'POST') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const idAlm = Number(body.id_almacen);
    const idProd = Number(body.id_producto);
    const cant = Number(body.cantidad);
    const p = db.productos.find((x) => x.id_producto === idProd);
    if (!p) throw makeError('Producto no encontrado.', 404);
    if (!p.usa_inventario) throw makeError(MSJ.msj7, 409);
    if (!(cant > 0)) throw makeError(MSJ.msj2, 400);

    const numLote = String(body.numero_lote || '').trim();
    const fCad = body.fecha_caducidad ? String(body.fecha_caducidad).slice(0, 10) : null;
    if (p.maneja_lotes_caducidad && (!numLote || !fCad)) throw makeError(MSJ.msj2, 400);
    if (fCad && fCad <= isoDate(0)) throw makeError(MSJ.msj6, 409);

    let st = db.stock.find((s) => s.id_producto === idProd && s.id_almacen === idAlm);
    const costo = Number(body.costo_unitario || p.precio_costo);
    if (!st) {
      st = { id_inventario: nextId(db), id_producto: idProd, id_almacen: idAlm, stock_actual: 0, stock_minimo: 5, stock_maximo: 50, costo_promedio: costo };
      db.stock.push(st);
    }
    const ant = Number(st.stock_actual);
    st.costo_promedio = r2((ant * Number(st.costo_promedio) + cant * costo) / Math.max(0.001, ant + cant));
    st.stock_actual = r3(ant + cant);

    let idLote = null;
    if (numLote || fCad) {
      idLote = nextId(db);
      db.lotes.unshift({
        id_lote: idLote, id_inventario: st.id_inventario, id_producto: idProd, id_almacen: idAlm,
        numero_lote: numLote || `LOT-${idLote}`, fecha_ingreso: isoDate(0), fecha_caducidad: fCad,
        cantidad_inicial: cant, cantidad_restante: cant, costo_unitario: costo, estatus: 'VIGENTE',
      });
    }
    db.movimientos.unshift({
      id_movimiento: nextId(db), id_inventario: st.id_inventario, id_producto: idProd, id_almacen: idAlm,
      id_usuario: user.id_usuario, id_lote: idLote, tipo_movimiento: 'ENTRADA_STOCK', naturaleza: 'ENTRADA',
      cantidad: cant, stock_anterior: ant, stock_nuevo: st.stock_actual, costo_unitario: costo,
      importe_total: r2(cant * costo), es_salida_kit: 0, motivo: body.motivo || 'Entrada de mercancía', fecha_movimiento: isoDateTime(0),
    });
    syncLotesYAlertas(db);
    saveDb(db);
    return { id_lote: idLote, stock_nuevo: st.stock_actual, mensaje: MSJ.msj8 };
  }

  if (pathname === '/inventario/ajustes' && method === 'GET') {
    requireUser(db, ['ADMINISTRADOR']);
    return db.ajustes.map((a) => {
      const p = db.productos.find((x) => x.id_producto === a.id_producto);
      const alm = db.almacenes.find((x) => x.id_almacen === a.id_almacen);
      return { ...a, sku: p?.sku || '', producto: p?.descripcion || '', almacen: alm?.nombre || '' };
    });
  }

  if (pathname === '/inventario/ajustes' && method === 'POST') {
    requireUser(db, ['ADMINISTRADOR']);
    const idAlm = Number(body.id_almacen);
    const idProd = Number(body.id_producto);
    const tipo = body.tipo_ajuste;
    const cant = Number(body.cantidad);
    const motivo = String(body.motivo || '').trim();
    if (!idAlm || !idProd || !motivo || !Number.isFinite(cant) || (tipo !== 'CONTEO_FISICO' && !(cant > 0)) || (tipo === 'CONTEO_FISICO' && cant < 0)) {
      throw makeError(MSJ.msj2, 400);
    }
    const p = db.productos.find((x) => x.id_producto === idProd);
    if (!p || !p.usa_inventario) throw makeError(MSJ.msj7, 409);
    const st = db.stock.find((s) => s.id_producto === idProd && s.id_almacen === idAlm);
    if (!st) throw makeError(MSJ.msj3, 409);

    const ant = Number(st.stock_actual);
    const nvo = tipo === 'CONTEO_FISICO' ? cant : tipo === 'ENTRADA' ? r3(ant + cant) : r3(ant - cant);
    if (nvo < 0) throw makeError(MSJ.msj3, 409);

    st.stock_actual = nvo;
    if (body.id_lote) {
      const lt = db.lotes.find((l) => l.id_lote === Number(body.id_lote));
      if (lt) {
        const diff = r3(nvo - ant);
        lt.cantidad_restante = Math.max(0, r3(Number(lt.cantidad_restante) + diff));
      }
    }
    const folio = `AJ-2026-${String(db.ajustes.length + 1).padStart(4, '0')}`;
    db.ajustes.unshift({
      id_ajuste: nextId(db), folio, fecha_ajuste: isoDateTime(0), id_almacen: idAlm, id_producto: idProd,
      tipo_ajuste: tipo, existencia_anterior: ant, existencia_nueva: nvo, usuario_admin: user.nombre_completo, motivo,
    });
    db.movimientos.unshift({
      id_movimiento: nextId(db), id_inventario: st.id_inventario, id_producto: idProd, id_almacen: idAlm,
      id_usuario: user.id_usuario, id_lote: body.id_lote || null, tipo_movimiento: `AJUSTE_${tipo}`,
      naturaleza: nvo >= ant ? 'ENTRADA' : 'SALIDA', cantidad: Math.abs(r3(nvo - ant)),
      stock_anterior: ant, stock_nuevo: nvo, costo_unitario: st.costo_promedio,
      importe_total: r2(Math.abs(nvo - ant) * st.costo_promedio), es_salida_kit: 0, motivo, fecha_movimiento: isoDateTime(0),
    });
    syncLotesYAlertas(db);
    const alertaMin = st.stock_minimo > 0 && nvo <= st.stock_minimo;
    saveDb(db);
    return { folio, alerta_minimo: alertaMin, mensaje: alertaMin ? `${MSJ.msj1} ${MSJ.msj4}` : MSJ.msj1 };
  }

  if (pathname === '/inventario/bajo-minimo') {
    const idAlm = Number(params.get('id_almacen') || 0);
    const idDep = Number(params.get('id_departamento') || 0);
    return db.stock.filter((s) => {
      const p = db.productos.find((x) => x.id_producto === s.id_producto);
      if (!p || !p.activo || !p.usa_inventario) return false;
      if (idAlm && s.id_almacen !== idAlm) return false;
      if (idDep && p.id_departamento !== idDep) return false;
      return s.stock_minimo > 0 && stockVigenteEnAlmacen(db, s.id_producto, s.id_almacen) <= s.stock_minimo;
    }).map((s) => {
      const p = db.productos.find((x) => x.id_producto === s.id_producto);
      const alm = db.almacenes.find((a) => a.id_almacen === s.id_almacen);
      const dep = db.departamentos.find((d) => d.id_departamento === p.id_departamento);
      const vig = stockVigenteEnAlmacen(db, s.id_producto, s.id_almacen);
      return {
        id_inventario: s.id_inventario, sku: p.sku, codigo_barras: principalCodigo(db, p.id_producto),
        descripcion: p.descripcion, almacen: alm?.nombre || '', departamento: dep?.nombre || '',
        stock_actual: vig, stock_minimo: s.stock_minimo, stock_maximo: s.stock_maximo,
        sugerencia_pedido: Math.max(1, r3((s.stock_maximo || s.stock_minimo * 2) - vig)),
      };
    });
  }

  if (pathname === '/inventario/reporte-valuado') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const idAlm = Number(params.get('id_almacen') || 0);
    const idDep = Number(params.get('id_departamento') || 0);
    const incLotes = params.get('incluir_lotes') !== '0';
    let totalValor = 0;
    let totalUnidades = 0;
    const items = [];
    for (const s of db.stock) {
      const p = db.productos.find((x) => x.id_producto === s.id_producto);
      if (!p || !p.activo || !p.usa_inventario) continue;
      if (idAlm && s.id_almacen !== idAlm) continue;
      if (idDep && p.id_departamento !== idDep) continue;
      const vig = stockVigenteEnAlmacen(db, s.id_producto, s.id_almacen);
      const val = r2(vig * Number(s.costo_promedio));
      totalValor = r2(totalValor + val);
      totalUnidades = r3(totalUnidades + vig);
      const alm = db.almacenes.find((a) => a.id_almacen === s.id_almacen);
      const dep = db.departamentos.find((d) => d.id_departamento === p.id_departamento);
      const lotesVig = incLotes ? db.lotes.filter((l) => l.id_producto === p.id_producto && l.id_almacen === s.id_almacen && l.estatus !== 'CADUCADO' && l.cantidad_restante > 0) : [];
      items.push({
        id_inventario: s.id_inventario, sku: p.sku, descripcion: p.descripcion, almacen: alm?.nombre || '',
        departamento: dep?.nombre || '', costo_promedio: s.costo_promedio, precio_venta: p.precio_venta,
        existencia_vigente: vig, valor_valuado: val, lotes_vigentes: lotesVig,
      });
    }
    return { items, total_unidades: totalUnidades, total_valor: totalValor };
  }

  if (pathname === '/inventario/kardex') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const idProd = Number(params.get('id_producto') || 0);
    if (!idProd) throw makeError(MSJ.msj2, 400);
    const idAlm = Number(params.get('id_almacen') || 0);
    const fIni = params.get('fecha_inicio') || '';
    const fFin = params.get('fecha_fin') || '';
    if (fIni && fFin && fIni > fFin) throw makeError(MSJ.msj19, 400);

    const p = db.productos.find((x) => x.id_producto === idProd);
    const movs = db.movimientos
      .filter((m) => {
        if (m.id_producto !== idProd) return false;
        if (idAlm && m.id_almacen !== idAlm) return false;
        const d = m.fecha_movimiento.slice(0, 10);
        if (fIni && d < fIni) return false;
        if (fFin && d > fFin) return false;
        return true;
      })
      .slice()
      .sort((a, b) => a.fecha_movimiento.localeCompare(b.fecha_movimiento))
      .map((m) => ({
        ...m,
        almacen: db.almacenes.find((a) => a.id_almacen === m.id_almacen)?.nombre || '',
        numero_lote: db.lotes.find((l) => l.id_lote === m.id_lote)?.numero_lote || null,
        responsable: db.usuarios.find((u) => u.id_usuario === m.id_usuario)?.nombre_completo || '',
        entrada_cantidad: m.naturaleza === 'ENTRADA' ? m.cantidad : 0,
        entrada_total: m.naturaleza === 'ENTRADA' ? m.importe_total : 0,
        salida_cantidad: m.naturaleza === 'SALIDA' ? m.cantidad : 0,
        salida_total: m.naturaleza === 'SALIDA' ? m.importe_total : 0,
      }));
    return { producto: p, movimientos: movs };
  }

  if (pathname === '/inventario/reporte-movimientos') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const fIni = params.get('fecha_inicio') || '';
    const fFin = params.get('fecha_fin') || '';
    if (fIni && fFin && fIni > fFin) throw makeError(MSJ.msj19, 400);
    const idAlm = Number(params.get('id_almacen') || 0);
    const idDep = Number(params.get('id_departamento') || 0);
    const idUsr = Number(params.get('id_usuario') || 0);
    const grp = params.get('tipo_grupo') || 'TODOS';

    return db.movimientos.filter((m) => {
      const d = m.fecha_movimiento.slice(0, 10);
      if (fIni && d < fIni) return false;
      if (fFin && d > fFin) return false;
      if (idAlm && m.id_almacen !== idAlm) return false;
      if (idUsr && m.id_usuario !== idUsr) return false;
      const p = db.productos.find((x) => x.id_producto === m.id_producto);
      if (idDep && p?.id_departamento !== idDep) return false;
      if (grp === 'ENTRADAS' && m.tipo_movimiento !== 'ENTRADA_STOCK') return false;
      if (grp === 'SALIDAS_VENTA' && m.tipo_movimiento !== 'SALIDA_VENTA') return false;
      if (grp === 'AJUSTES' && !m.tipo_movimiento.startsWith('AJUSTE_')) return false;
      if (grp === 'TRASPASOS' && !m.tipo_movimiento.startsWith('TRASPASO_')) return false;
      return true;
    }).map((m) => {
      const p = db.productos.find((x) => x.id_producto === m.id_producto);
      const u = db.usuarios.find((x) => x.id_usuario === m.id_usuario);
      return {
        ...m,
        sku: p?.sku || '',
        producto: p?.descripcion || '',
        almacen: db.almacenes.find((a) => a.id_almacen === m.id_almacen)?.nombre || '',
        departamento: db.departamentos.find((d) => d.id_departamento === p?.id_departamento)?.nombre || '',
        responsable: u?.nombre_completo || '',
        rol_responsable: u?.rol || '',
      };
    });
  }

  if (pathname === '/inventario/traspasos' && method === 'GET') {
    requireUser(db, ['ADMINISTRADOR']);
    return db.traspasos.map((t) => ({
      ...t,
      sku: db.productos.find((p) => p.id_producto === t.id_producto)?.sku || '',
      producto: db.productos.find((p) => p.id_producto === t.id_producto)?.descripcion || '',
      almacen_origen: db.almacenes.find((a) => a.id_almacen === t.id_almacen_origen)?.nombre || '',
      almacen_destino: db.almacenes.find((a) => a.id_almacen === t.id_almacen_destino)?.nombre || '',
    }));
  }

  if (pathname === '/inventario/traspasos' && method === 'POST') {
    requireUser(db, ['ADMINISTRADOR']);
    const orig = Number(body.id_almacen_origen);
    const dest = Number(body.id_almacen_destino);
    const idProd = Number(body.id_producto);
    const cant = Number(body.cantidad);
    if (!orig || !dest || orig === dest || !idProd || !(cant > 0)) throw makeError(MSJ.msj2, 400);

    const p = db.productos.find((x) => x.id_producto === idProd);
    if (!p || !p.usa_inventario) throw makeError(MSJ.msj7, 409);

    const stOrig = db.stock.find((s) => s.id_producto === idProd && s.id_almacen === orig);
    const vigOrig = stockVigenteEnAlmacen(db, idProd, orig);
    if (!stOrig || vigOrig < cant) {
      const hasExp = db.lotes.some((l) => l.id_producto === idProd && l.id_almacen === orig && l.estatus === 'CADUCADO' && l.cantidad_restante > 0);
      throw makeError(p.maneja_lotes_caducidad && hasExp ? MSJ.msj6 : MSJ.msj3, 409);
    }

    let stDest = db.stock.find((s) => s.id_producto === idProd && s.id_almacen === dest);
    if (!stDest) {
      stDest = { id_inventario: nextId(db), id_producto: idProd, id_almacen: dest, stock_actual: 0, stock_minimo: stOrig.stock_minimo, stock_maximo: stOrig.stock_maximo, costo_promedio: stOrig.costo_promedio };
      db.stock.push(stDest);
    }
    const antOrig = Number(stOrig.stock_actual);
    const antDest = Number(stDest.stock_actual);
    stOrig.stock_actual = r3(antOrig - cant);
    stDest.stock_actual = r3(antDest + cant);

    let loteNom = null;
    if (p.maneja_lotes_caducidad) {
      let rem = cant;
      const lotes = db.lotes.filter((l) => l.id_producto === idProd && l.id_almacen === orig && l.estatus !== 'CADUCADO' && l.cantidad_restante > 0)
        .sort((a, b) => String(a.fecha_caducidad).localeCompare(String(b.fecha_caducidad)));
      for (const l of lotes) {
        if (rem <= 0) break;
        const take = Math.min(rem, Number(l.cantidad_restante));
        l.cantidad_restante = r3(Number(l.cantidad_restante) - take);
        if (l.cantidad_restante <= 0) l.estatus = 'AGOTADO';
        rem = r3(rem - take);
        loteNom = l.numero_lote;
        db.lotes.unshift({
          id_lote: nextId(db), id_inventario: stDest.id_inventario, id_producto: idProd, id_almacen: dest,
          numero_lote: l.numero_lote, fecha_ingreso: isoDate(0), fecha_caducidad: l.fecha_caducidad,
          cantidad_inicial: take, cantidad_restante: take, costo_unitario: l.costo_unitario, estatus: l.estatus,
        });
      }
    }

    const folio = `TR-2026-${String(db.traspasos.length + 1).padStart(4, '0')}`;
    db.traspasos.unshift({
      id_traspaso: nextId(db), folio, fecha_traspaso: isoDateTime(0), id_producto: idProd, numero_lote: loteNom,
      id_almacen_origen: orig, id_almacen_destino: dest, cantidad: cant, usuario: user.nombre_completo, estado: 'COMPLETADO',
    });
    db.movimientos.unshift({ id_movimiento: nextId(db), id_inventario: stDest.id_inventario, id_producto: idProd, id_almacen: dest, id_usuario: user.id_usuario, id_lote: null, tipo_movimiento: 'TRASPASO_ENTRADA', naturaleza: 'ENTRADA', cantidad: cant, stock_anterior: antDest, stock_nuevo: stDest.stock_actual, costo_unitario: stOrig.costo_promedio, importe_total: r2(cant * stOrig.costo_promedio), es_salida_kit: 0, motivo: `Traspaso ${folio} (entrada)`, fecha_movimiento: isoDateTime(0) });
    db.movimientos.unshift({ id_movimiento: nextId(db), id_inventario: stOrig.id_inventario, id_producto: idProd, id_almacen: orig, id_usuario: user.id_usuario, id_lote: null, tipo_movimiento: 'TRASPASO_SALIDA', naturaleza: 'SALIDA', cantidad: cant, stock_anterior: antOrig, stock_nuevo: stOrig.stock_actual, costo_unitario: stOrig.costo_promedio, importe_total: r2(cant * stOrig.costo_promedio), es_salida_kit: 0, motivo: `Traspaso ${folio} (salida)`, fecha_movimiento: isoDateTime(0) });

    syncLotesYAlertas(db);
    saveDb(db);
    return { id_traspaso: nextId(db), folio, mensaje: MSJ.msj1 };
  }

  if (pathname === '/inventario/descuento-venta' && method === 'POST') {
    const idAlm = Number(body.id_almacen || 1);
    const items = body.items || [];
    const folio = body.folio_venta || `V-${String(db.ventas.length + 1).padStart(6, '0')}`;
    const snap = JSON.stringify(db);
    try {
      let totalVenta = 0;
      const idVenta = nextId(db);
      for (const it of items) {
        const idProd = Number(it.id_producto);
        const qty = Number(it.cantidad);
        const p = db.productos.find((x) => x.id_producto === idProd);
        if (!p || !(qty > 0)) throw makeError(MSJ.msj2, 400);
        totalVenta = r2(totalVenta + qty * Number(p.precio_venta));
        db.detalle_ventas.push({ id_detalle: nextId(db), id_venta: idVenta, id_producto: idProd, cantidad: qty, importe: r2(qty * Number(p.precio_venta)) });

        if (!p.usa_inventario) continue;
        if (p.modalidad_venta === 'KIT') {
          const comps = db.componentes_kit.filter((c) => c.id_producto_padre === idProd);
          for (const c of comps) {
            descontarPeps(db, {
              idProducto: c.id_producto_componente, idAlmacen: idAlm,
              cantidad: r3(qty * Number(c.cantidad_componente)), idUsuario: user.id_usuario,
              tipoMovimiento: 'SALIDA_VENTA', motivo: `Venta ${folio} (Kit ${p.sku})`, isKit: true,
            });
          }
        } else {
          descontarPeps(db, {
            idProducto: idProd, idAlmacen: idAlm, cantidad: qty, idUsuario: user.id_usuario,
            tipoMovimiento: 'SALIDA_VENTA', motivo: `Venta ${folio}`, isKit: false,
          });
        }
      }
      db.ventas.unshift({ id_venta: idVenta, folio, fecha_hora: isoDateTime(0), tipo_venta: 'CONTADO', estado: 'COMPLETADA', caja_numero: 'CAJA-01', total: totalVenta, id_almacen: idAlm });
      syncLotesYAlertas(db);
      saveDb(db);
      const minPend = db.alertas.filter((a) => !a.atendida && a.tipo_alerta === 'STOCK_MINIMO').length;
      return { folio_venta: folio, alertas_minimo: minPend, mensaje: minPend > 0 ? `${MSJ.msj1} ${MSJ.msj4}` : MSJ.msj1 };
    } catch (err) {
      saveDb(JSON.parse(snap));
      throw err;
    }
  }

  if (pathname === '/inventario/alertas') {
    const tipo = params.get('tipo') || 'TODAS';
    const idAlm = Number(params.get('id_almacen') || 0);
    return db.alertas.filter((al) => {
      if (tipo !== 'TODAS' && al.tipo_alerta !== tipo) return false;
      const st = db.stock.find((s) => s.id_inventario === al.id_inventario);
      if (idAlm && st?.id_almacen !== idAlm) return false;
      return true;
    }).map((al) => {
      const st = db.stock.find((s) => s.id_inventario === al.id_inventario);
      const p = db.productos.find((x) => x.id_producto === st?.id_producto);
      const alm = db.almacenes.find((a) => a.id_almacen === st?.id_almacen);
      const l = db.lotes.find((x) => x.id_lote === al.id_lote);
      return {
        ...al, sku: p?.sku || '', producto: p?.descripcion || '',
        id_almacen: st?.id_almacen, almacen: alm?.nombre || '',
        numero_lote: l?.numero_lote || null, fecha_caducidad: l?.fecha_caducidad || null,
      };
    });
  }

  if (pathname === '/inventario/alertas/sincronizar' && method === 'POST') {
    syncLotesYAlertas(db);
    saveDb(db);
    return { ok: true, mensaje: 'Alertas y caducidades sincronizadas.' };
  }

  if (pathname.match(/^\/inventario\/alertas\/\d+\/atender$/) && method === 'PATCH') {
    const id = Number(pathname.split('/')[3]);
    const al = db.alertas.find((a) => a.id_alerta === id);
    if (!al) throw makeError('Alerta no encontrada.', 404);
    al.atendida = 1;
    al.fecha_atencion = isoDateTime(0);
    saveDb(db);
    return { ok: true, id_alerta: id };
  }

  // -------- INTEGRACION --------
  if (pathname === '/integracion/sucursales') return db.sucursales;
  if (pathname === '/integracion/usuarios') return db.usuarios.map(({ password, pin, ...rest }) => rest);
  if (pathname === '/integracion/clientes') return db.clientes;
  if (pathname === '/integracion/ventas') return db.ventas;
  if (pathname === '/integracion/turnos') return db.turnos;
  if (pathname === '/integracion/integridad') {
    return [
      { referencia: 'almacen.id_sucursal', huerfanos: db.almacenes.filter((a) => !db.sucursales.some((s) => s.id_sucursal === a.id_sucursal)).length },
      { referencia: 'historial_precio_costo.id_producto', huerfanos: db.historial_tarifas.filter((h) => !db.productos.some((p) => p.id_producto === h.id_producto)).length },
      { referencia: 'movimiento_inventario.id_usuario', huerfanos: db.movimientos.filter((m) => !db.usuarios.some((u) => u.id_usuario === m.id_usuario)).length },
      { referencia: 'int_venta.id_almacen (almacen)', huerfanos: db.ventas.filter((v) => !db.almacenes.some((a) => a.id_almacen === v.id_almacen)).length },
      { referencia: 'int_detalle_venta.id_producto (producto)', huerfanos: db.detalle_ventas.filter((d) => !db.productos.some((p) => p.id_producto === d.id_producto)).length },
    ];
  }

  if (pathname === '/auditoria/corte-anual') {
    requireUser(db, ['ADMINISTRADOR']);
    return { ok: true, algoritmo: 'AES-256-GCM', registros: db.movimientos.length + db.historial_tarifas.length };
  }

  throw makeError(`Ruta no disponible: ${pathname}`, 404);
}

export async function demoDownload(rawPath, fallbackFilename, options = {}) {
  const db = loadDb();
  const user = requireUser(db);
  const [pathname, qs = ''] = rawPath.split('?');
  const params = new URLSearchParams(qs);
  const formato = params.get('formato') || 'xlsx';
  const body = options.body ? JSON.parse(options.body) : {};

  if (pathname === '/productos/importar/plantilla') {
    requireUser(db, ['ADMINISTRADOR']);
    return exportSpreadsheet(
      [
        { header: 'codigo_barras', key: 'codigo_barras' },
        { header: 'sku', key: 'sku' },
        { header: 'descripcion', key: 'descripcion' },
        { header: 'departamento', key: 'departamento' },
        { header: 'modalidad_venta', key: 'modalidad_venta' },
        { header: 'precio_costo', key: 'precio_costo' },
        { header: 'precio_venta', key: 'precio_venta' },
        { header: 'usa_inventario', key: 'usa_inventario' },
        { header: 'stock_inicial', key: 'stock_inicial' },
        { header: 'stock_minimo', key: 'stock_minimo' },
      ],
      [{ codigo_barras: '2909911223344', sku: 'SOP-01', descripcion: 'Sopa Instantánea 64 g', departamento: 'Abarrotes', modalidad_venta: 'UNIDAD', precio_costo: 10, precio_venta: 14, usa_inventario: 1, stock_inicial: 12, stock_minimo: 4 }],
      'plantilla_productos_abarrotec.xlsx',
      'xlsx'
    );
  }

  if (pathname === '/productos/exportar') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const items = await demoRequest(`/productos?${qs}`);
    return exportSpreadsheet(
      [
        { header: 'Código', key: 'codigo_barras_principal' },
        { header: 'SKU', key: 'sku' },
        { header: 'Descripción', key: 'descripcion' },
        { header: 'Departamento', key: 'departamento' },
        { header: 'Modalidad', key: 'modalidad_venta' },
        { header: 'Costo', key: 'precio_costo' },
        { header: 'Precio Venta', key: 'precio_venta' },
        { header: 'Existencia', key: 'stock_total' },
      ],
      items,
      `catalogo_productos.${formato}`,
      formato
    );
  }

  if (pathname === '/productos/historial-ventas/exportar') {
    const res = await demoRequest(`/productos/historial-ventas?${qs}`);
    return exportSpreadsheet(
      [
        { header: 'Código', key: 'codigo' },
        { header: 'Producto', key: 'descripcion' },
        { header: 'Departamento', key: 'departamento' },
        { header: 'Cantidad vendida', key: 'cantidad_vendida' },
        { header: 'Precio vigente', key: 'precio_venta' },
        { header: 'Importe total', key: 'importe_total' },
      ],
      res.items,
      'historial_ventas_producto.xlsx',
      'xlsx'
    );
  }

  if (pathname === '/productos/etiquetas/generar') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const list = (body.items || []).map((it) => {
      const p = db.productos.find((x) => x.id_producto === Number(it.id_producto));
      if (!p) return null;
      const code = it.forzar_290 ? gen290(db) : principalCodigo(db, p.id_producto);
      const uni = db.unidades.find((u) => u.id_unidad === p.id_unidad_venta)?.codigo || 'PZA';
      return { codigo: code, descripcion: p.descripcion, precio_venta: p.precio_venta, unidad_venta: uni, copias: it.copias || 1 };
    }).filter(Boolean);
    if (!list.length) throw makeError(MSJ.msj2, 400);
    return buildLabelsPdf(list, body.formato, body.incluir_precio !== false, body.incluir_unidad !== false);
  }

  if (pathname === '/productos/lista-precios/exportar') {
    const res = await demoRequest(`/productos/lista-precios?${qs}`);
    if (!res.items.length) throw makeError(MSJ.msj9, 404);
    if (formato === 'pdf') return buildPriceListPdf(res.items, params.get('agrupar_departamento') === '1');
    return exportSpreadsheet(
      [
        { header: 'Código', key: 'codigo_barras_principal' },
        { header: 'Producto', key: 'descripcion' },
        { header: 'Departamento', key: 'departamento' },
        { header: 'Precio Público', key: 'precio_venta' },
        { header: 'Mayoreo', key: 'mayoreo_texto' },
        { header: 'Promoción', key: 'promocion_texto' },
      ],
      res.items,
      'lista_comercial_precios.xlsx',
      'xlsx'
    );
  }

  if (pathname === '/inventario/bajo-minimo/export') {
    requireUser(db, ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA']);
    const rows = await demoRequest(`/inventario/bajo-minimo?${qs}`);
    return exportSpreadsheet(
      [
        { header: 'SKU', key: 'sku' },
        { header: 'Producto', key: 'descripcion' },
        { header: 'Almacén', key: 'almacen' },
        { header: 'Existencia', key: 'stock_actual' },
        { header: 'Mínimo', key: 'stock_minimo' },
        { header: 'Sugerencia pedido', key: 'sugerencia_pedido' },
      ],
      rows,
      `productos_bajo_minimo.${formato}`,
      formato
    );
  }

  if (pathname === '/inventario/reporte-valuado/export') {
    const res = await demoRequest(`/inventario/reporte-valuado?${qs}`);
    return exportSpreadsheet(
      [
        { header: 'SKU', key: 'sku' },
        { header: 'Producto', key: 'descripcion' },
        { header: 'Almacén', key: 'almacen' },
        { header: 'Existencia Vigente', key: 'existencia_vigente' },
        { header: 'Costo Promedio', key: 'costo_promedio' },
        { header: 'Valor Valuado', key: 'valor_valuado' },
      ],
      res.items,
      `reporte_valuado.${formato}`,
      formato
    );
  }

  if (pathname === '/inventario/kardex/export') {
    const res = await demoRequest(`/inventario/kardex?${qs}`);
    return exportSpreadsheet(
      [
        { header: 'Fecha', key: 'fecha_movimiento' },
        { header: 'Almacén', key: 'almacen' },
        { header: 'Tipo', key: 'tipo_movimiento' },
        { header: 'Motivo', key: 'motivo' },
        { header: 'Entrada', key: 'entrada_cantidad' },
        { header: 'Salida', key: 'salida_cantidad' },
        { header: 'Saldo', key: 'stock_nuevo' },
        { header: 'Responsable', key: 'responsable' },
      ],
      res.movimientos,
      `kardex.${formato}`,
      formato
    );
  }

  if (pathname === '/inventario/reporte-movimientos/export') {
    const rows = await demoRequest(`/inventario/reporte-movimientos?${qs}`);
    return exportSpreadsheet(
      [
        { header: 'Fecha', key: 'fecha_movimiento' },
        { header: 'Almacén', key: 'almacen' },
        { header: 'Producto', key: 'producto' },
        { header: 'Movimiento', key: 'tipo_movimiento' },
        { header: 'Había', key: 'stock_anterior' },
        { header: 'Cantidad', key: 'cantidad' },
        { header: 'Hay', key: 'stock_nuevo' },
        { header: 'Responsable', key: 'responsable' },
      ],
      rows,
      `movimientos.${formato}`,
      formato
    );
  }

  void user;
  throw makeError('Exportación no disponible.', 404);
}
