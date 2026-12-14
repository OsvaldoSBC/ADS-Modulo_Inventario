const BASE = '/api';

export function getToken() {
  return localStorage.getItem('abarrotec_token') || '';
}

export function setToken(token) {
  if (token) localStorage.setItem('abarrotec_token', token);
  else localStorage.removeItem('abarrotec_token');
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || `Error HTTP ${res.status}`);
    err.status = res.status;
    err.code = data?.code || null;
    throw err;
  }
  return data;
}

export async function downloadFile(path, fallbackFilename = 'reporte.xlsx') {
  const token = getToken();
  const res = await fetch(`${BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.error || `Error al descargar (${res.status})`);
  }
  const blob = await res.blob();
  const disp = res.headers.get('Content-Disposition') || '';
  const match = disp.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : fallbackFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const api = {
  health: () => request('/health'),
  auth: {
    login: (username, password) =>
      request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
    me: () => request('/auth/me'),
  },
  catalogos: () => request('/catalogos'),
  productos: (q = '') => request(`/productos${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  productoDetalle: (id) => request(`/productos/${id}`),
  inventario: {
    resumen: () => request('/inventario/resumen'),
    almacenes: () => request('/inventario/almacenes'),
    stock: (params = {}) => {
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
      return request(`/inventario/stock${qs.toString() ? `?${qs}` : ''}`);
    },
    lotes: () => request('/inventario/lotes'),
    registrarEntrada: (body) =>
      request('/inventario/entradas', { method: 'POST', body: JSON.stringify(body) }),
    ajustes: () => request('/inventario/ajustes'),
    registrarAjuste: (body) =>
      request('/inventario/ajustes', { method: 'POST', body: JSON.stringify(body) }),
    bajoMinimo: (params = {}) => {
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
      return request(`/inventario/bajo-minimo${qs.toString() ? `?${qs}` : ''}`);
    },
    reporteValuado: (params = {}) => {
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
      return request(`/inventario/reporte-valuado${qs.toString() ? `?${qs}` : ''}`);
    },
    reporteMovimientos: (params = {}) => {
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
      return request(`/inventario/reporte-movimientos${qs.toString() ? `?${qs}` : ''}`);
    },
    kardex: (params = {}) => {
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
      return request(`/inventario/kardex${qs.toString() ? `?${qs}` : ''}`);
    },
    traspasos: () => request('/inventario/traspasos'),
    registrarTraspaso: (body) =>
      request('/inventario/traspasos', { method: 'POST', body: JSON.stringify(body) }),
    descuentoVenta: (body) =>
      request('/inventario/descuento-venta', { method: 'POST', body: JSON.stringify(body) }),
    alertas: (params = {}) => {
      const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined));
      return request(`/inventario/alertas${qs.toString() ? `?${qs}` : ''}`);
    },
    sincronizarAlertas: () => request('/inventario/alertas/sincronizar', { method: 'POST' }),
    atenderAlerta: (id) => request(`/inventario/alertas/${id}/atender`, { method: 'PATCH' }),
  },
  integracion: {
    sucursales: () => request('/integracion/sucursales'),
    usuarios: () => request('/integracion/usuarios'),
    clientes: () => request('/integracion/clientes'),
    ventas: () => request('/integracion/ventas'),
    turnos: () => request('/integracion/turnos'),
    integridad: () => request('/integracion/integridad'),
  },
};
