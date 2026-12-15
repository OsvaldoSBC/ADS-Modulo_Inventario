import React, { useCallback, useEffect, useState } from 'react';
import { IconChartBar, IconFileSpreadsheet, IconPrinter } from '@tabler/icons-react';
import { api, downloadFile } from '../../api.js';
import ToastBanner from '../../components/ToastBanner.jsx';

export default function ProductoVentasPage({ catalogos }) {
  const hoy = new Date().toISOString().slice(0, 10);
  const [periodo, setPeriodo] = useState('MES');
  const [fechaInicio, setFechaInicio] = useState(`${hoy.slice(0, 8)}01`);
  const [fechaFin, setFechaFin] = useState(hoy);
  const [caja, setCaja] = useState('TODAS');
  const [idDepto, setIdDepto] = useState('');
  const [data, setData] = useState({ items: [], total_vendido: 0, total_unidades: 0, mensaje: '' });
  const [toast, setToast] = useState(null);

  const consultar = useCallback(async () => {
    setToast(null);
    try {
      const res = await api.producto.historialVentas({
        periodo,
        fecha_inicio: fechaInicio,
        fecha_fin: fechaFin,
        caja,
        id_departamento: idDepto,
      });
      setData(res);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }, [periodo, fechaInicio, fechaFin, caja, idDepto]);

  useEffect(() => {
    consultar();
  }, [consultar]);

  async function exportar() {
    try {
      const qs = new URLSearchParams(
        Object.entries({
          periodo,
          fecha_inicio: fechaInicio,
          fecha_fin: fechaFin,
          caja,
          id_departamento: idDepto,
          formato: 'xlsx',
        }).filter(([, v]) => v)
      ).toString();
      await downloadFile(`/productos/historial-ventas/exportar?${qs}`, 'historial_ventas_producto.xlsx');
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
            <h2>Historial de ventas por producto</h2>
            <div className="main-card-sub">Agrupado sobre ventas COMPLETADAS con control de rango de fechas (MP-RN17)</div>
          </div>
          <div className="no-print" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-soft btn-sm" onClick={exportar}>
              <IconFileSpreadsheet size={15} /> Exportar Excel
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()}>
              <IconPrinter size={15} /> Imprimir
            </button>
          </div>
        </div>

        <div className="main-card-body">
          <div className="form-grid no-print" style={{ marginBottom: 16 }}>
            <div className="field">
              <label htmlFor="hv-per">Periodo</label>
              <select id="hv-per" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
                <option value="HOY">Hoy</option>
                <option value="SEMANA">Últimos 7 días</option>
                <option value="MES">Mes actual</option>
                <option value="PERSONALIZADO">Rango personalizado</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="hv-ini">Fecha inicio</label>
              <input
                id="hv-ini"
                type="date"
                value={fechaInicio}
                onChange={(e) => {
                  setPeriodo('PERSONALIZADO');
                  setFechaInicio(e.target.value);
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="hv-fin">Fecha fin</label>
              <input
                id="hv-fin"
                type="date"
                value={fechaFin}
                onChange={(e) => {
                  setPeriodo('PERSONALIZADO');
                  setFechaFin(e.target.value);
                }}
              />
            </div>

            <div className="field">
              <label htmlFor="hv-caja">Caja</label>
              <select id="hv-caja" value={caja} onChange={(e) => setCaja(e.target.value)}>
                <option value="TODAS">Todas las cajas</option>
                {(catalogos.cajas || []).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="hv-dep">Departamento</label>
              <select id="hv-dep" value={idDepto} onChange={(e) => setIdDepto(e.target.value)}>
                <option value="">Todos</option>
                {(catalogos.departamentos || []).map((d) => (
                  <option key={d.id_departamento} value={d.id_departamento}>{d.nombre}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <button type="button" className="btn btn-purple" onClick={consultar}>
                <IconChartBar size={16} /> Consultar
              </button>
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
                  <th>Cantidad vendida</th>
                  <th>Precio vigente</th>
                  <th>Importe vendido</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((r) => (
                  <tr key={r.id_producto}>
                    <td><code>{r.codigo}</code></td>
                    <td><strong>{r.descripcion}</strong></td>
                    <td>{r.departamento}</td>
                    <td>{Number(r.cantidad_vendida).toFixed(3)}</td>
                    <td>${Number(r.precio_venta).toFixed(2)}</td>
                    <td><strong>${Number(r.importe_total).toFixed(2)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 20, marginTop: 14, fontSize: 15, fontWeight: 700, color: 'var(--grey-900)' }}>
            <span>Unidades: {Number(data.total_unidades || 0).toFixed(3)}</span>
            <span>Total Vendido: ${Number(data.total_vendido || 0).toFixed(2)}</span>
          </div>
        </div>
      </section>
    </>
  );
}
