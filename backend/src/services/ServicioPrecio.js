import { msj } from '../utils/mensajes.js';

export function redondear2(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 100) / 100;
}

export function redondear3(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round((num + Number.EPSILON) * 1000) / 1000;
}

export function normalizarReglaRedondeo(regla) {
  const raw = String(regla || 'SIN_REDONDEO').trim().replace('.', '');
  if (raw === '00' || raw === '50' || raw === '90') return raw;
  return 'SIN_REDONDEO';
}

export function calcularPrecioRedondeado(precioCosto, porcentajeGanancia, reglaRedondeo = 'SIN_REDONDEO') {
  const costo = redondear2(precioCosto);
  const gan = Number(porcentajeGanancia);
  if (!Number.isFinite(costo) || costo < 0 || !Number.isFinite(gan) || gan < 0) {
    return 0;
  }
  const base = redondear2(costo * (1 + gan / 100));
  const regla = normalizarReglaRedondeo(reglaRedondeo);
  const entero = Math.floor(base);
  const frac = redondear2(base - entero);

  if (regla === '00') {
    return frac === 0 ? entero : entero + 1;
  }
  if (regla === '50') {
    if (frac === 0) return entero;
    return frac <= 0.5 ? redondear2(entero + 0.5) : entero + 1;
  }
  if (regla === '90') {
    return frac <= 0.9 ? redondear2(entero + 0.9) : redondear2(entero + 1.9);
  }
  return base;
}

export function calcularPorcentajeGanancia(precioCosto, precioVenta) {
  const costo = redondear2(precioCosto);
  const venta = redondear2(precioVenta);
  if (costo <= 0) return 0;
  return redondear2(((venta - costo) / costo) * 100);
}

export function validarMargenMinimo({ precioCosto, precioVenta, escalas = [], precioPromocional = null }) {
  const costo = redondear2(precioCosto);
  const venta = redondear2(precioVenta);
  if (venta < costo) {
    return { ok: false, motivo: msj('msj15') };
  }
  for (const esc of escalas) {
    if (redondear2(esc.precio_unitario) < costo) {
      return { ok: false, motivo: msj('msj15', `escala nivel ${esc.nivel}`) };
    }
  }
  if (precioPromocional !== null && precioPromocional !== undefined && redondear2(precioPromocional) < costo) {
    return { ok: false, motivo: msj('msj15', 'precio promocional') };
  }
  return { ok: true, motivo: '' };
}

export function calcularStockArmableKit(componentes = [], stockDisponibleMap = new Map()) {
  if (!componentes.length) return 0;
  let minKit = Infinity;
  for (const comp of componentes) {
    const reqQty = redondear3(comp.cantidad_componente);
    if (!(reqQty > 0)) continue;
    const disp = Number(stockDisponibleMap.get(Number(comp.id_producto_componente)) ?? 0);
    const armables = Math.floor(disp / reqQty);
    if (armables < minKit) minKit = armables;
  }
  return Number.isFinite(minKit) ? Math.max(0, minKit) : 0;
}

export function generarEan13ConDigito(base12) {
  const clean = String(base12).replace(/\D/g, '').padStart(12, '0').slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i += 1) {
    const d = Number(clean[i]);
    sum += i % 2 === 0 ? d : d * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return `${clean}${check}`;
}

export async function registrarHistorialTarifa(
  conn,
  {
    idProducto,
    idUsuario,
    idUsuarioAutoriza = null,
    origenCambio = 'EDICION_MANUAL',
    costoAnterior,
    costoNuevo,
    precioAnterior,
    precioNuevo,
    motivo,
  }
) {
  await conn.query(
    `INSERT INTO historial_precio_costo (
      id_producto, id_usuario, id_usuario_autoriza, origen_cambio,
      costo_anterior, costo_nuevo, precio_anterior, precio_nuevo, motivo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      idProducto,
      idUsuario,
      idUsuarioAutoriza,
      origenCambio,
      redondear2(costoAnterior),
      redondear2(costoNuevo),
      redondear2(precioAnterior),
      redondear2(precioNuevo),
      String(motivo || 'Actualización').trim().slice(0, 255),
    ]
  );
}
