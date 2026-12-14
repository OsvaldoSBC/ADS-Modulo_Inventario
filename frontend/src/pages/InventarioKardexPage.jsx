import React, { useEffect, useState } from 'react';
import { IconClipboardList, IconReportAnalytics, IconFileSpreadsheet, IconPrinter } from '@tabler/icons-react';
import { api, downloadFile } from '../api.js';
import ToastBanner from '../components/ToastBanner.jsx';

export default function InventarioKardexPage({ productos, almacenes, catalogos, usuarios }) {
  const [subTab, setSubTab] = useState('kardex');
  const [toast, setToast] = useState(null);

  // Kardex por producto (MI-CU6)
  const [kForm, setKForm] = useState({
    id_producto: String(productos[0]?.id_producto || ''),
    id_almacen: '',
    fecha_inicio: '',
    fecha_fin: '',
  });
  const [kardexData, setKardexData] = useState({ producto: null, movimientos: [] });

  // Reporte de movimientos (MI-CU5)
  const hoy = new Date().toISOString().slice(0, 10);
  const semanaAtras = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const [mForm, setMForm] = useState({
    fecha_inicio: semanaAtras,
    fecha_fin: hoy,
    id_almacen: '',
    tipo_grupo: 'TODOS',
    id_departamento: '',
    id_usuario: '',
  });
  const [movRows, setMovRows] = useState([]);

  useEffect(() => {
    setKForm((f) => ({ ...f, id_producto: f.id_producto || String(productos[0]?.id_producto || '') }));
  }, [productos]);

  async function consultarKardex(e) {
    if (e) e.preventDefault();
    setToast(null);
    if (!kForm.id_producto) {
      setToast({ type: 'err', message: 'msj2: Selecciona un producto para consultar el Kardex.' });
      return;
    }
    try {
      const res = await api.inventario.kardex(kForm);
      setKardexData(res);
      if (!res.movimientos.length) {
        setToast({ type: 'warn', message: 'msj9: El producto no registra movimientos en el periodo elegido.' });
      }
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  async function consultarMovs(e) {
    if (e) e.preventDefault();
    setToast(null);
    try {
      const res = await api.inventario.reporteMovimientos(mForm);
      setMovRows(res);
      if (!res.length) {
        setToast({ type: 'warn', message: 'msj9: No se encontraron movimientos en el periodo seleccionado.' });
      }
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  useEffect(() => {
    if (kForm.id_producto) consultarKardex();
  }, [kForm.id_producto]);

  useEffect(() => {
    consultarMovs();
  }, []);

  async function exportKardex(formato) {
    setToast(null);
    try {
      const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(kForm).filter(([, v]) => v)), formato });
      await downloadFile(`/inventario/kardex/export?${qs}`, `kardex.${formato}`);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  async function exportMovs(formato) {
    setToast(null);
    try {
      const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(mForm).filter(([, v]) => v)), formato });
      await downloadFile(`/inventario/reporte-movimientos/export?${qs}`, `movimientos.${formato}`);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  return (
    <>
      <div className="subtabs no-print">
        <button type="button" className={`subtab-btn ${subTab === 'kardex' ? 'active' : ''}`} onClick={() => setSubTab('kardex')}>
          <IconClipboardList size={16} /> Kardex por producto (MI-CU6)
        </button>
        <button type="button" className={`subtab-btn ${subTab === 'reporte_mov' ? 'active' : ''}`} onClick={() => setSubTab('reporte_mov')}>
          <IconReportAnalytics size={16} /> Reporte de movimientos (MI-CU5)
        </button>
      </div>

      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {subTab === 'kardex' && (
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Bitácora histórica inmutable — Kardex (MI-CU6 / MI-RN1)</h2>
              <div className="main-card-sub">Solo lectura · Protegida contra UPDATE y DELETE mediante triggers en MySQL</div>
            </div>
            <div className="no-print" style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-purple btn-sm" onClick={() => exportKardex('xlsx')} disabled={!kardexData.movimientos.length}>
                <IconFileSpreadsheet size={16} /> Excel
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()} disabled={!kardexData.movimientos.length}>
                <IconPrinter size={16} /> Imprimir
              </button>
            </div>
          </div>

          <div className="main-card-body no-print" style={{ borderBottom: '1px solid var(--grey-200)' }}>
            <form className="form-grid" onSubmit={consultarKardex}>
              <div className="field" style={{ gridColumn: 'span 2' }}>
                <label>Producto</label>
                <select value={kForm.id_producto} onChange={(e) => setKForm({ ...kForm, id_producto: e.target.value })}>
                  {productos.map((p) => (
                    <option key={p.id_producto} value={p.id_producto}>{p.sku} · {p.descripcion}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Almacén</label>
                <select value={kForm.id_almacen} onChange={(e) => setKForm({ ...kForm, id_almacen: e.target.value })}>
                  <option value="">Todos</option>
                  {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Desde</label>
                <input type="date" value={kForm.fecha_inicio} onChange={(e) => setKForm({ ...kForm, fecha_inicio: e.target.value })} />
              </div>
              <div className="field">
                <label>Hasta</label>
                <input type="date" value={kForm.fecha_fin} onChange={(e) => setKForm({ ...kForm, fecha_fin: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-purple">Consultar Kardex</button>
            </form>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Almacén</th>
                  <th>Tipo / Lote</th>
                  <th>Motivo</th>
                  <th>Entrada</th>
                  <th>Salida</th>
                  <th>Costo Unit.</th>
                  <th>Saldo</th>
                  <th>Responsable</th>
                </tr>
              </thead>
              <tbody>
                {kardexData.movimientos.map((m) => (
                  <tr key={m.id_movimiento}>
                    <td>{new Date(m.fecha_movimiento).toLocaleString('es-MX')}</td>
                    <td>{m.almacen}</td>
                    <td>
                      <span className={`badge ${m.naturaleza === 'ENTRADA' ? 'ok' : 'warn'}`}>{m.tipo_movimiento}</span>
                      {m.numero_lote && <div style={{ fontSize: 11.5, color: 'var(--grey-500)', marginTop: 2 }}>{m.numero_lote}</div>}
                      {Boolean(m.es_salida_kit) && <span className="badge purple" style={{ marginLeft: 4 }}>KIT</span>}
                    </td>
                    <td style={{ whiteSpace: 'normal', minWidth: 180 }}>{m.motivo}</td>
                    <td>{m.entrada_cantidad > 0 ? `+${m.entrada_cantidad} ($${Number(m.entrada_total).toFixed(2)})` : '—'}</td>
                    <td>{m.salida_cantidad > 0 ? `-${m.salida_cantidad} ($${Number(m.salida_total).toFixed(2)})` : '—'}</td>
                    <td>${Number(m.costo_unitario).toFixed(2)}</td>
                    <td><strong>{m.stock_nuevo}</strong></td>
                    <td>{m.responsable || '—'}</td>
                  </tr>
                ))}
                {!kardexData.movimientos.length && (
                  <tr><td colSpan={9} style={{ color: 'var(--grey-500)' }}>msj9: Sin movimientos registrados para este criterio.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {subTab === 'reporte_mov' && (
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Reporte operativo de movimientos (MI-CU5)</h2>
              <div className="main-card-sub">Detalle cronológico con Había / Cantidad / Hay, responsable, rol y departamento</div>
            </div>
            <div className="no-print" style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-purple btn-sm" onClick={() => exportMovs('xlsx')} disabled={!movRows.length}>
                <IconFileSpreadsheet size={16} /> Excel
              </button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => window.print()} disabled={!movRows.length}>
                <IconPrinter size={16} /> Imprimir
              </button>
            </div>
          </div>

          <div className="main-card-body no-print" style={{ borderBottom: '1px solid var(--grey-200)' }}>
            <form className="form-grid" onSubmit={consultarMovs}>
              <div className="field">
                <label>Fecha inicio</label>
                <input type="date" value={mForm.fecha_inicio} onChange={(e) => setMForm({ ...mForm, fecha_inicio: e.target.value })} />
              </div>
              <div className="field">
                <label>Fecha fin</label>
                <input type="date" value={mForm.fecha_fin} onChange={(e) => setMForm({ ...mForm, fecha_fin: e.target.value })} />
              </div>
              <div className="field">
                <label>Almacén</label>
                <select value={mForm.id_almacen} onChange={(e) => setMForm({ ...mForm, id_almacen: e.target.value })}>
                  <option value="">Todos</option>
                  {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Tipo de movimiento</label>
                <select value={mForm.tipo_grupo} onChange={(e) => setMForm({ ...mForm, tipo_grupo: e.target.value })}>
                  <option value="TODOS">Todos</option>
                  <option value="ENTRADAS">Entradas</option>
                  <option value="SALIDAS_VENTA">Salidas por venta</option>
                  <option value="AJUSTES">Ajustes / Merma / Conteo</option>
                  <option value="TRASPASOS">Traspasos</option>
                </select>
              </div>
              <div className="field">
                <label>Departamento</label>
                <select value={mForm.id_departamento} onChange={(e) => setMForm({ ...mForm, id_departamento: e.target.value })}>
                  <option value="">Todos</option>
                  {(catalogos.departamentos || []).map((d) => <option key={d.id_departamento} value={d.id_departamento}>{d.nombre}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Responsable</label>
                <select value={mForm.id_usuario} onChange={(e) => setMForm({ ...mForm, id_usuario: e.target.value })}>
                  <option value="">Todos</option>
                  {usuarios.map((u) => <option key={u.id_usuario} value={u.id_usuario}>{u.nombre_completo}</option>)}
                </select>
              </div>
              <button type="submit" className="btn btn-purple">Consultar</button>
            </form>
          </div>

          <div className="table-wrap table-compact">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Almacén</th>
                  <th>Producto</th>
                  <th>Depto.</th>
                  <th>Movimiento</th>
                  <th>Había</th>
                  <th>Modif.</th>
                  <th>Hay</th>
                  <th>Responsable</th>
                </tr>
              </thead>
              <tbody>
                {movRows.map((m) => {
                  const dt = new Date(m.fecha_movimiento);
                  const rolLabel = m.rol_responsable === 'EMPLEADO_CONFIANZA' ? 'Emp. Confianza' : m.rol_responsable;
                  return (
                    <tr key={m.id_movimiento}>
                      <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                        <div>{dt.toLocaleDateString('es-MX')}</div>
                        <div style={{ color: 'var(--grey-500)', fontSize: 11 }}>{dt.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}</div>
                      </td>
                      <td>{m.almacen}</td>
                      <td style={{ minWidth: 165 }}>
                        <code>{m.sku}</code>
                        <div style={{ fontSize: 12.5 }}>{m.producto}</div>
                      </td>
                      <td>{m.departamento}</td>
                      <td><span className={`badge ${m.naturaleza === 'ENTRADA' ? 'ok' : 'warn'}`}>{m.tipo_movimiento}</span></td>
                      <td>{m.stock_anterior}</td>
                      <td><strong>{m.naturaleza === 'ENTRADA' ? '+' : '-'}{m.cantidad}</strong></td>
                      <td><strong>{m.stock_nuevo}</strong></td>
                      <td>
                        <div style={{ whiteSpace: 'nowrap' }}>{m.responsable || '—'}</div>
                        {rolLabel && <span className="badge blue" style={{ marginTop: 3 }}>{rolLabel}</span>}
                      </td>
                    </tr>
                  );
                })}
                {!movRows.length && (
                  <tr><td colSpan={9} style={{ color: 'var(--grey-500)' }}>msj9: Sin movimientos en los criterios seleccionados.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
