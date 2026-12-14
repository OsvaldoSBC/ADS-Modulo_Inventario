import React, { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ToastBanner from '../components/ToastBanner.jsx';

export default function InventarioLotesPage({ lotes, productos, almacenes, onChanged }) {
  const { can } = useAuth();
  const puedeEscribir = can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA');
  const esEmpleado = !puedeEscribir;

  const [filtroEstatus, setFiltroEstatus] = useState('TODOS');
  const [filtroAlmacen, setFiltroAlmacen] = useState('');
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    id_producto: String(productos.find((p) => p.maneja_lotes_caducidad)?.id_producto || productos[0]?.id_producto || ''),
    id_almacen: String(almacenes[0]?.id_almacen || ''),
    numero_lote: '',
    fecha_caducidad: '',
    cantidad: '',
    costo_unitario: '',
  });

  const filtrados = lotes.filter((l) => {
    if (filtroEstatus !== 'TODOS' && l.estatus !== filtroEstatus) return false;
    if (filtroAlmacen && String(l.id_almacen) !== String(filtroAlmacen)) return false;
    return true;
  });

  async function handleCrearLote(e) {
    e.preventDefault();
    setToast(null);
    setBusy(true);
    try {
      const res = await api.inventario.registrarEntrada({
        id_producto: Number(form.id_producto),
        id_almacen: Number(form.id_almacen),
        numero_lote: form.numero_lote,
        fecha_caducidad: form.fecha_caducidad || null,
        cantidad: Number(form.cantidad),
        costo_unitario: Number(form.costo_unitario || 0),
      });
      setToast({ type: 'ok', message: res.mensaje });
      setForm((f) => ({ ...f, numero_lote: '', fecha_caducidad: '', cantidad: '', costo_unitario: '' }));
      await onChanged();
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      {puedeEscribir && (
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Registrar entrada de lote (MI-CU1 / MI-RN7)</h2>
              <div className="main-card-sub">El trigger de BD bloquea automáticamente lotes con fecha caducada (msj6)</div>
            </div>
          </div>
          <div className="main-card-body">
            <form className="form-grid" onSubmit={handleCrearLote}>
              <div className="field">
                <label>Producto</label>
                <select value={form.id_producto} onChange={(e) => setForm({ ...form, id_producto: e.target.value })}>
                  {productos.filter((p) => p.usa_inventario).map((p) => (
                    <option key={p.id_producto} value={p.id_producto}>{p.sku} · {p.descripcion}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Almacén</label>
                <select value={form.id_almacen} onChange={(e) => setForm({ ...form, id_almacen: e.target.value })}>
                  {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Número de lote *</label>
                <input required placeholder="Ej. LOT-2026-X" value={form.numero_lote} onChange={(e) => setForm({ ...form, numero_lote: e.target.value })} />
              </div>
              <div className="field">
                <label>Caducidad</label>
                <input type="date" value={form.fecha_caducidad} onChange={(e) => setForm({ ...form, fecha_caducidad: e.target.value })} />
              </div>
              <div className="field">
                <label>Cantidad *</label>
                <input type="number" step="0.001" min="0.001" required value={form.cantidad} onChange={(e) => setForm({ ...form, cantidad: e.target.value })} />
              </div>
              <div className="field">
                <label>Costo unit. ($)</label>
                <input type="number" step="0.01" min="0" value={form.costo_unitario} onChange={(e) => setForm({ ...form, costo_unitario: e.target.value })} />
              </div>
              <button type="submit" className="btn btn-purple" disabled={busy}>
                {busy ? 'Guardando...' : 'Ingresar lote'}
              </button>
            </form>
          </div>
        </section>
      )}

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Lotes ordenados por método PEPS (MI-RN3)</h2>
            <div className="main-card-sub">Despacho automático priorizando fecha de caducidad más próxima</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <select value={filtroAlmacen} onChange={(e) => setFiltroAlmacen(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--grey-300)' }}>
              <option value="">Todos los almacenes</option>
              {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
            </select>
            <select value={filtroEstatus} onChange={(e) => setFiltroEstatus(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--grey-300)' }}>
              <option value="TODOS">Todos los estatus</option>
              <option value="VIGENTE">VIGENTE</option>
              <option value="POR_VENCER">POR_VENCER (&lt; 30 días)</option>
              <option value="CADUCADO">CADUCADO</option>
              <option value="AGOTADO">AGOTADO</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Lote</th>
                <th>Producto</th>
                <th>Almacén</th>
                <th>Ingreso</th>
                <th>Caducidad</th>
                <th>Inicial / Restante</th>
                {!esEmpleado && <th>Costo unit.</th>}
                <th>Estatus</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((l) => (
                <tr key={l.id_lote}>
                  <td><strong>{l.numero_lote}</strong></td>
                  <td><code>{l.sku}</code> · {l.producto}</td>
                  <td>{l.almacen}</td>
                  <td>{new Date(l.fecha_ingreso).toLocaleDateString('es-MX')}</td>
                  <td>{l.fecha_caducidad ? new Date(l.fecha_caducidad).toLocaleDateString('es-MX') : 'Sin caducidad'}</td>
                  <td>{l.cantidad_inicial} / <strong>{l.cantidad_restante}</strong></td>
                  {!esEmpleado && <td>${Number(l.costo_unitario).toFixed(2)}</td>}
                  <td>
                    <span className={`badge ${l.estatus === 'VIGENTE' ? 'ok' : l.estatus === 'POR_VENCER' ? 'warn' : l.estatus === 'AGOTADO' ? 'blue' : 'err'}`}>
                      {l.estatus}
                    </span>
                  </td>
                </tr>
              ))}
              {!filtrados.length && (
                <tr><td colSpan={esEmpleado ? 7 : 8} style={{ color: 'var(--grey-500)' }}>msj9: Sin lotes para este filtro.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
