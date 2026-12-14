const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(data?.error || `Error HTTP ${res.status}`);
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  resumen: () => request('/inventario/resumen'),
  catalogos: () => request('/catalogos'),
  productos: (q = '') => request(`/productos${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  crearProducto: (body) => request('/productos', { method: 'POST', body: JSON.stringify(body) }),
  eliminarProducto: (id) => request(`/productos/${id}`, { method: 'DELETE' }),
  almacenes: () => request('/inventario/almacenes'),
  stock: () => request('/inventario/stock'),
  lotes: () => request('/inventario/lotes'),
  crearLote: (body) => request('/inventario/lotes', { method: 'POST', body: JSON.stringify(body) }),
  traspasos: () => request('/inventario/traspasos'),
  crearTraspaso: (body) => request('/inventario/traspasos', { method: 'POST', body: JSON.stringify(body) }),
  movimientos: () => request('/inventario/movimientos'),
  registrarMovimiento: (body) =>
    request('/inventario/movimientos', { method: 'POST', body: JSON.stringify(body) }),
  alertas: () => request('/inventario/alertas'),
  atenderAlerta: (id) => request(`/inventario/alertas/${id}/atender`, { method: 'PATCH' }),
  integracion: {
    sucursales: () => request('/integracion/sucursales'),
    usuarios: () => request('/integracion/usuarios'),
    clientes: () => request('/integracion/clientes'),
    ventas: () => request('/integracion/ventas'),
    formasPago: () => request('/integracion/formas-pago'),
    turnos: () => request('/integracion/turnos'),
  },
};
