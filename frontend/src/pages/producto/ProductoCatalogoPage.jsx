import React, { useCallback, useEffect, useState } from 'react';
import {
  IconPackages,
  IconBox,
  IconFolder,
  IconFileSpreadsheet,
  IconBarcode,
  IconFileText,
  IconEdit,
  IconSearch,
} from '@tabler/icons-react';
import { api, downloadFile } from '../../api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import ToastBanner from '../../components/ToastBanner.jsx';

export default function ProductoCatalogoPage({ catalogos, searchQuery, onEditProducto, onNavigate }) {
  const { can } = useAuth();
  const puedeAdmin = can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA');

  const [q, setQ] = useState(searchQuery || '');
  const [depto, setDepto] = useState('');
  const [prov, setProv] = useState('');
  const [estado, setEstado] = useState('ACTIVOS');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, total_paginas: 1, mensaje: '' });
  const [toast, setToast] = useState(null);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    setQ(searchQuery || '');
    setPage(1);
  }, [searchQuery]);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const res = await api.producto.catalogo({
        q,
        id_departamento: depto,
        id_proveedor: prov,
        estado,
        page,
        limit: 20,
      });
      setData(res);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    } finally {
      setCargando(false);
    }
  }, [q, depto, prov, estado, page]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function exportar(formato) {
    try {
      const qs = new URLSearchParams(
        Object.entries({ q, id_departamento: depto, id_proveedor: prov, estado, formato }).filter(([, v]) => v)
      ).toString();
      await downloadFile(`/productos/exportar?${qs}`, `catalogo_productos.${formato}`);
      setToast({ type: 'ok', message: 'msj18: Operación realizada correctamente en el catálogo de productos.' });
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  const activosVisibles = data.items.filter((p) => p.activo).length;
  const kitsVisibles = data.items.filter((p) => p.modalidad_venta === 'KIT').length;

  return (
    <>
      <div className="berry-kpi-grid">
        <div className="berry-hero-card purple">
          <div className="hero-card-content">
            <div className="hero-top">
              <div className="hero-avatar">
                <IconPackages size={24} />
              </div>
              <span className="badge" style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}>
                Catálogo
              </span>
            </div>
            <div className="hero-value">{data.total}</div>
            <div className="hero-label">Artículos encontrados ({activosVisibles} en página)</div>
          </div>
        </div>

        <div className="berry-hero-card blue">
          <div className="hero-card-content">
            <div className="hero-top">
              <div className="hero-avatar">
                <IconBox size={24} />
              </div>
              <span className="badge" style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}>
                Fórmula F2
              </span>
            </div>
            <div className="hero-value">{kitsVisibles}</div>
            <div className="hero-label">Paquetes / Kits en vista actual</div>
          </div>
        </div>

        <div className="berry-side-stack">
          <div className="berry-mini-card blue">
            <div className="mini-icon-box">
              <IconFolder size={22} />
            </div>
            <div className="mini-meta">
              <div className="mini-val">{(catalogos.departamentos || []).length}</div>
              <div className="mini-lbl">Departamentos registrados</div>
            </div>
          </div>

          <div className="berry-mini-card white">
            <div className="mini-icon-box">
              <IconBarcode size={22} />
            </div>
            <div className="mini-meta">
              <div className="mini-val">{(catalogos.proveedores || []).length}</div>
              <div className="mini-lbl">Proveedores activos</div>
            </div>
          </div>
        </div>
      </div>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Catálogo de Productos</h2>
            <div className="main-card-sub">Búsqueda por código o descripción (comodín %), existencias y cálculo F2 de kits</div>
          </div>
          {puedeAdmin && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => exportar('xlsx')}>
                <IconFileSpreadsheet size={15} /> Exportar Excel
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => exportar('csv')}>
                <IconFileSpreadsheet size={15} /> CSV
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('etiquetas')}>
                <IconBarcode size={15} /> Etiquetas 290
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('lista_precios')}>
                <IconFileText size={15} /> Lista de precios
              </button>
            </div>
          )}
        </div>

        <div className="main-card-body">
          <div className="form-grid" style={{ marginBottom: 16 }}>
            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="cat-buscar">Buscar por código o descripción (admite %)</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="cat-buscar"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Ej. %leche% o 7501000000011"
                  style={{ paddingLeft: 34 }}
                />
                <IconSearch size={15} style={{ position: 'absolute', left: 10, top: 11, color: 'var(--grey-500)' }} />
              </div>
            </div>

            <div className="field">
              <label htmlFor="cat-prov">Proveedor</label>
              <select
                id="cat-prov"
                value={prov}
                onChange={(e) => {
                  setProv(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Todos</option>
                {(catalogos.proveedores || []).map((pr) => (
                  <option key={pr.id_proveedor} value={pr.id_proveedor}>
                    {pr.nombre_comercial}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="cat-depto">Departamento</label>
              <select
                id="cat-depto"
                value={depto}
                onChange={(e) => {
                  setDepto(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">Todos</option>
                {(catalogos.departamentos || []).map((d) => (
                  <option key={d.id_departamento} value={d.id_departamento}>
                    {d.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="cat-estado">Estado</label>
              <select
                id="cat-estado"
                value={estado}
                onChange={(e) => {
                  setEstado(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ACTIVOS">Activos</option>
                <option value="INACTIVOS">Inactivos</option>
                <option value="TODOS">Todos</option>
              </select>
            </div>
          </div>

          {data.mensaje && (
            <div className="toast-banner warn" role="status">
              <span>{data.mensaje}</span>
            </div>
          )}

          <div className="table-wrap">
            <table className="table-compact">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Descripción</th>
                  <th>Departamento</th>
                  <th>Modalidad</th>
                  {puedeAdmin && <th>Costo</th>}
                  <th>Precio Venta</th>
                  <th>Mayoreo</th>
                  <th>Existencia</th>
                  <th>Mín / Máx</th>
                  {puedeAdmin && <th>Acción</th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id_producto}>
                    <td>
                      <code>{p.codigo_barras_principal || p.sku}</code>
                    </td>
                    <td>
                      <strong style={{ color: 'var(--grey-900)' }}>{p.descripcion}</strong>
                      {!p.activo && (
                        <span className="badge err" style={{ marginLeft: 6 }}>
                          Inactivo
                        </span>
                      )}
                    </td>
                    <td>{p.departamento}</td>
                    <td>
                      <span className={`badge ${p.modalidad_venta === 'KIT' ? 'blue' : p.modalidad_venta === 'GRANEL' ? 'purple' : 'ok'}`}>
                        {p.modalidad_venta}
                      </span>
                    </td>
                    {puedeAdmin && <td>${Number(p.precio_costo).toFixed(2)}</td>}
                    <td>
                      <strong style={{ color: 'var(--grey-900)' }}>${Number(p.precio_venta).toFixed(2)}</strong>
                    </td>
                    <td style={{ color: 'var(--grey-500)' }}>{p.mayoreo_resumen}</td>
                    <td>
                      {p.usa_inventario ? (
                        <strong>
                          {p.modalidad_venta === 'KIT' ? `${p.stock_armable_kit ?? 0} armables` : Number(p.stock_total ?? 0)}
                        </strong>
                      ) : (
                        <span style={{ color: 'var(--grey-500)' }}>Sin inv.</span>
                      )}
                    </td>
                    <td style={{ color: 'var(--grey-500)' }}>
                      {p.usa_inventario ? `${p.stock_minimo} / ${p.stock_maximo}` : '—'}
                    </td>
                    {puedeAdmin && (
                      <td>
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => onEditProducto(p.id_producto)}
                        >
                          <IconEdit size={14} /> Editar
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {!cargando && data.items.length === 0 && (
                  <tr>
                    <td colSpan={puedeAdmin ? 10 : 8} style={{ textAlign: 'center', padding: 24, color: 'var(--grey-500)' }}>
                      Sin registros para mostrar.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {data.total_paginas > 1 && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 10, marginTop: 14 }}>
              <button type="button" className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage((x) => x - 1)}>
                Anterior
              </button>
              <span style={{ fontSize: 12.5, color: 'var(--grey-500)' }}>
                Página {data.page} de {data.total_paginas}
              </span>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page >= data.total_paginas}
                onClick={() => setPage((x) => x + 1)}
              >
                Siguiente
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
