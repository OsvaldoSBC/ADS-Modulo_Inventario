import React, { useCallback, useEffect, useState } from 'react';
import { IconFileText, IconDownload, IconPrinter } from '@tabler/icons-react';
import { api, downloadFile } from '../../api.js';
import ToastBanner from '../../components/ToastBanner.jsx';

export default function ProductoListaPreciosPage({ catalogos }) {
  const [idDepto, setIdDepto] = useState('');
  const [incluirMayoreo, setIncluirMayoreo] = useState(true);
  const [incluirPromociones, setIncluirPromociones] = useState(true);
  const [agruparDepto, setAgruparDepto] = useState(false);
  const [data, setData] = useState({ items: [], mensaje: '' });
  const [toast, setToast] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const res = await api.producto.listaPrecios({ id_departamento: idDepto });
      setData(res);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }, [idDepto]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function exportar(formato) {
    try {
      const qs = new URLSearchParams({
        id_departamento: idDepto,
        incluir_mayoreo: incluirMayoreo ? '1' : '0',
        incluir_promociones: incluirPromociones ? '1' : '0',
        agrupar_departamento: agruparDepto ? '1' : '0',
        formato,
      }).toString();
      await downloadFile(`/productos/lista-precios/exportar?${qs}`, `lista_comercial_precios.${formato}`);
      setToast({ type: 'ok', message: 'msj18: Operación realizada correctamente en el catálogo de productos.' });
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  return (
    <>
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Lista comercial de precios para venta</h2>
            <div className="main-card-sub">Precios públicos vigentes excluyendo costos de compra y márgenes internos (MP-RN16)</div>
          </div>
          <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-purple btn-sm" onClick={() => exportar('pdf')}>
              <IconFileText size={15} /> Descargar PDF
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => exportar('xlsx')}>
              <IconDownload size={15} /> Exportar Excel
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
              <IconPrinter size={15} /> Imprimir
            </button>
          </div>
        </div>

        <div className="main-card-body">
          <div className="form-grid no-print" style={{ marginBottom: 16 }}>
            <div className="field">
              <label htmlFor="lp-dep">Departamento</label>
              <select id="lp-dep" value={idDepto} onChange={(e) => setIdDepto(e.target.value)}>
                <option value="">Todos los departamentos</option>
                {(catalogos.departamentos || []).map((d) => (
                  <option key={d.id_departamento} value={d.id_departamento}>{d.nombre}</option>
                ))}
              </select>
            </div>

            <div className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 16, gridColumn: 'span 2' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
                <input type="checkbox" checked={incluirMayoreo} onChange={(e) => setIncluirMayoreo(e.target.checked)} style={{ width: 'auto' }} />
                Incluir mayoreo
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
                <input type="checkbox" checked={incluirPromociones} onChange={(e) => setIncluirPromociones(e.target.checked)} style={{ width: 'auto' }} />
                Incluir promociones
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0 }}>
                <input type="checkbox" checked={agruparDepto} onChange={(e) => setAgruparDepto(e.target.checked)} style={{ width: 'auto' }} />
                Agrupar por departamento
              </label>
            </div>
          </div>

          {data.mensaje && <div className="toast-banner warn">{data.mensaje}</div>}

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Producto</th>
                  <th>Departamento</th>
                  <th>Unidad / Modo</th>
                  <th>Precio Público</th>
                  {incluirMayoreo && <th>Mayoreo</th>}
                  {incluirPromociones && <th>Promoción vigente</th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((p) => (
                  <tr key={p.id_producto}>
                    <td><code>{p.codigo_barras_principal}</code></td>
                    <td><strong>{p.descripcion}</strong></td>
                    <td>{p.departamento}</td>
                    <td>{p.unidad_venta} ({p.modalidad_venta})</td>
                    <td><strong>${Number(p.precio_venta).toFixed(2)}</strong></td>
                    {incluirMayoreo && <td style={{ color: 'var(--grey-500)' }}>{p.mayoreo_texto || '—'}</td>}
                    {incluirPromociones && <td style={{ color: 'var(--purple-dark)' }}>{p.promocion_texto || '—'}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}
