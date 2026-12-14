import React, { useEffect, useState } from 'react';
import { IconFileSpreadsheet, IconPrinter } from '@tabler/icons-react';
import { api, downloadFile } from '../api.js';
import ToastBanner from '../components/ToastBanner.jsx';

export default function InventarioValuadoPage({ almacenes, catalogos }) {
  const [idAlmacen, setIdAlmacen] = useState('');
  const [idDepartamento, setIdDepartamento] = useState('');
  const [incluirLotes, setIncluirLotes] = useState(true);
  const [data, setData] = useState({ items: [], total_unidades: 0, total_valor: 0 });
  const [toast, setToast] = useState(null);

  async function cargar() {
    setToast(null);
    try {
      const res = await api.inventario.reporteValuado({
        id_almacen: idAlmacen,
        id_departamento: idDepartamento,
        incluir_lotes: incluirLotes ? '1' : '0',
      });
      setData(res);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  useEffect(() => {
    cargar();
  }, [idAlmacen, idDepartamento, incluirLotes]);

  async function exportar(formato) {
    setToast(null);
    try {
      const qs = new URLSearchParams({
        ...(idAlmacen ? { id_almacen: idAlmacen } : {}),
        ...(idDepartamento ? { id_departamento: idDepartamento } : {}),
        formato,
      });
      await downloadFile(`/inventario/reporte-valuado/export?${qs}`, `reporte_valuado.${formato}`);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  return (
    <>
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <div className="berry-kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        <div className="berry-hero-card purple" style={{ minHeight: 120 }}>
          <div className="hero-card-content">
            <div className="hero-value" style={{ marginTop: 4 }}>
              ${Number(data.total_valor || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
            </div>
            <div className="hero-label">Valor monetario total vigente (Fórmula F7)</div>
          </div>
        </div>
        <div className="berry-hero-card blue" style={{ minHeight: 120 }}>
          <div className="hero-card-content">
            <div className="hero-value" style={{ marginTop: 4 }}>{data.total_unidades}</div>
            <div className="hero-label">Total de unidades vigentes (excluye caducados)</div>
          </div>
        </div>
      </div>

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Reporte valuado de inventario (MI-CU4)</h2>
            <div className="main-card-sub">Solo Administrador y Empleado de confianza · Excluye lotes caducados</div>
          </div>
          <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select value={idAlmacen} onChange={(e) => setIdAlmacen(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--grey-300)' }}>
              <option value="">Todos los almacenes</option>
              {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
            </select>
            <select value={idDepartamento} onChange={(e) => setIdDepartamento(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--grey-300)' }}>
              <option value="">Todos los departamentos</option>
              {(catalogos.departamentos || []).map((d) => <option key={d.id_departamento} value={d.id_departamento}>{d.nombre}</option>)}
            </select>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, cursor: 'pointer' }}>
              <input type="checkbox" checked={incluirLotes} onChange={(e) => setIncluirLotes(e.target.checked)} />
              Desglose lotes vigentes
            </label>
            <button type="button" className="btn btn-purple btn-sm" onClick={() => exportar('xlsx')} disabled={!data.items.length}>
              <IconFileSpreadsheet size={16} /> Excel
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => exportar('csv')} disabled={!data.items.length}>
              CSV
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()} disabled={!data.items.length}>
              <IconPrinter size={16} /> Imprimir
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Descripción</th>
                <th>Almacén</th>
                <th>Departamento</th>
                <th>Costo Prom.</th>
                <th>Precio Venta</th>
                <th>Existencia Vigente</th>
                <th>Valor Valuado</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <React.Fragment key={r.id_inventario}>
                  <tr>
                    <td><code>{r.sku}</code></td>
                    <td><strong>{r.descripcion}</strong></td>
                    <td>{r.almacen}</td>
                    <td>{r.departamento}</td>
                    <td>${Number(r.costo_promedio).toFixed(2)}</td>
                    <td>${Number(r.precio_venta).toFixed(2)}</td>
                    <td><strong>{r.existencia_vigente}</strong></td>
                    <td><strong style={{ color: 'var(--purple-dark)' }}>${Number(r.valor_valuado).toFixed(2)}</strong></td>
                  </tr>
                  {incluirLotes && (r.lotes_vigentes || []).length > 0 && (
                    <tr style={{ background: 'var(--grey-50)' }}>
                      <td colSpan={8} style={{ padding: '7px 14px 10px 34px', fontSize: 12 }}>
                        <strong style={{ color: 'var(--grey-600)' }}>Lotes vigentes: </strong>
                        {r.lotes_vigentes.map((l) => (
                          <span key={l.numero_lote} className={`badge ${l.estatus === 'POR_VENCER' ? 'warn' : 'ok'}`} style={{ marginRight: 6 }}>
                            {l.numero_lote}: {l.cantidad_restante} u. (cad. {l.fecha_caducidad ? new Date(l.fecha_caducidad).toLocaleDateString('es-MX') : 'N/A'})
                          </span>
                        ))}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
              {!data.items.length && (
                <tr><td colSpan={8} style={{ color: 'var(--grey-500)' }}>msj9: No se encontraron registros para el filtro seleccionado.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
