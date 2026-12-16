const BASE = '/api';

export function getToken() {
  return localStorage.getItem('abarrotec_token') || '';
}

export function setToken(token) {
  if (token) localStorage.setItem('abarrotec_token', token);
  else localStorage.removeItem('abarrotec_token');
}

function toQuery(params = {}) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined)
  );
  return qs.toString() ? `?${qs}` : '';
}

async function request(path, options = {}) {
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    const { demoRequest } = await import('./demoEngine.js');
    return demoRequest(path, options);
  }
  const token = getToken();
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error(data?.error || `Error HTTP ${res.status}`);
    err.status = res.status;
    err.code = data?.code || null;
    err.details = data?.details || null;
    throw err;
  }
  return data;
}

export async function downloadFile(path, fallbackFilename = 'reporte.xlsx', options = {}) {
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    const { demoDownload } = await import('./demoEngine.js');
    return demoDownload(path, fallbackFilename, options);
  }
  const token = getToken();
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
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
  return { filename, url };
}

export const api = {
  health: () => request('/health'),
  auth: {
    login: (username, password) =>
      request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
    me: () => request('/auth/me'),
    verificarPin: (pin) =>
      request('/auth/verificar-pin', { method: 'POST', body: JSON.stringify({ pin }) }),
  },
  catalogos: () => request('/catalogos'),
  productos: (q = '') => request(`/productos${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  productoDetalle: (id) => request(`/productos/${id}`),
  producto: {
    catalogo: (params = {}) => request(`/productos${toQuery({ paginado: 1, ...params })}`),
    similares: (q, excludeId = 0) => request(`/productos/similares${toQuery({ q, exclude_id: excludeId })}`),
    generar290: () => request('/productos/generar-codigo-290'),
    catalogoExterno: (codigo) => request(`/productos/catalogo-externo/${encodeURIComponent(codigo)}`),
    crear: (body) => request('/productos', { method: 'POST', body: JSON.stringify(body) }),
    actualizar: (id, body) => request(`/productos/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
    eliminar: (id, modo = 'ELIMINAR', motivo = '') =>
      request(`/productos/${id}${toQuery({ modo })}`, { method: 'DELETE', body: JSON.stringify({ modo, motivo }) }),
    historialTarifas: (idProducto = '') => request(`/productos/historial-tarifas${toQuery({ id_producto: idProducto })}`),
    historialVentas: (params = {}) => request(`/productos/historial-ventas${toQuery(params)}`),
    listaPrecios: (params = {}) => request(`/productos/lista-precios${toQuery(params)}`),
    prevalidarExcel: (formData) => request('/productos/importar/prevalidar', { method: 'POST', body: formData }),
    confirmarExcel: (body) => request('/productos/importar/confirmar', { method: 'POST', body: JSON.stringify(body) }),
    masivoPreview: (body) => request('/productos/actualizacion-masiva/preview', { method: 'POST', body: JSON.stringify(body) }),
    masivoAplicar: (body) => request('/productos/actualizacion-masiva/aplicar', { method: 'POST', body: JSON.stringify(body) }),
    generarEtiquetasPdf: (body) =>
      downloadFile('/productos/etiquetas/generar', 'etiquetas_abarrotec.pdf', {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    corteAnual: (anio) => request(`/auditoria/corte-anual${toQuery({ anio })}`),
  },
  departamentos: {
    listar: (q = '') => request(`/departamentos${toQuery({ q })}`),
    crear: (body) => request('/departamentos', { method: 'POST', body: JSON.stringify(body) }),
    eliminar: (id) => request(`/departamentos/${id}`, { method: 'DELETE' }),
  },
  promociones: {
    listar: () => request('/promociones'),
    crear: (body) => request('/promociones', { method: 'POST', body: JSON.stringify(body) }),
    eliminar: (id) => request(`/promociones/${id}`, { method: 'DELETE' }),
  },
  inventario: {
    resumen: () => request('/inventario/resumen'),
    almacenes: () => request('/inventario/almacenes'),
    stock: (params = {}) => request(`/inventario/stock${toQuery(params)}`),
    lotes: () => request('/inventario/lotes'),
    registrarEntrada: (body) =>
      request('/inventario/entradas', { method: 'POST', body: JSON.stringify(body) }),
    ajustes: () => request('/inventario/ajustes'),
    registrarAjuste: (body) =>
      request('/inventario/ajustes', { method: 'POST', body: JSON.stringify(body) }),
    bajoMinimo: (params = {}) => request(`/inventario/bajo-minimo${toQuery(params)}`),
    reporteValuado: (params = {}) => request(`/inventario/reporte-valuado${toQuery(params)}`),
    reporteMovimientos: (params = {}) => request(`/inventario/reporte-movimientos${toQuery(params)}`),
    kardex: (params = {}) => request(`/inventario/kardex${toQuery(params)}`),
    traspasos: () => request('/inventario/traspasos'),
    registrarTraspaso: (body) =>
      request('/inventario/traspasos', { method: 'POST', body: JSON.stringify(body) }),
    descuentoVenta: (body) =>
      request('/inventario/descuento-venta', { method: 'POST', body: JSON.stringify(body) }),
    alertas: (params = {}) => request(`/inventario/alertas${toQuery(params)}`),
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
