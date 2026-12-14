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
  catalogos: () => request('/catalogos'),
  productos: (q = '') => request(`/productos${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  crearProducto: (body) => request('/productos', { method: 'POST', body: JSON.stringify(body) }),
  almacenes: () => request('/inventario/almacenes'),
  stock: () => request('/inventario/stock'),
  movimientos: () => request('/inventario/movimientos'),
  registrarMovimiento: (body) =>
    request('/inventario/movimientos', { method: 'POST', body: JSON.stringify(body) }),
  alertas: () => request('/inventario/alertas'),
  integracion: {
    sucursales: () => request('/integracion/sucursales'),
    usuarios: () => request('/integracion/usuarios'),
    clientes: () => request('/integracion/clientes'),
    ventas: () => request('/integracion/ventas'),
    ordenesCompra: () => request('/integracion/ordenes-compra'),
  },
};
