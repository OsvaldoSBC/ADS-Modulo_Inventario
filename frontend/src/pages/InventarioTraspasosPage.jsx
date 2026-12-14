import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import ToastBanner from '../components/ToastBanner.jsx';
import { ConfirmModal } from '../components/Modal.jsx';

export default function InventarioTraspasosPage({ productos, almacenes, onChanged }) {
  const [traspasos, setTraspasos] = useState([]);
  const [toast, setToast] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    id_almacen_origen: '',
    id_almacen_destino: '',
    id_producto: '',
    cantidad: '',
    observaciones: '',
  });
  const [prodDetalle, setProdDetalle] = useState(null);

  async function cargarTraspasos() {
    try {
      setTraspasos(await api.inventario.traspasos());
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  useEffect(() => {
    cargarTraspasos();
  }, []);

  useEffect(() => {
    if (almacenes.length >= 2) {
      setForm((f) => ({
        ...f,
        id_almacen_origen: f.id_almacen_origen || String(almacenes[1]?.id_almacen || almacenes[0]?.id_almacen),
        id_almacen_destino: f.id_almacen_destino || String(almacenes[0]?.id_almacen),
        id_producto: f.id_producto || String(productos.find((p) => p.usa_inventario)?.id_producto || ''),
      }));
    }
  }, [almacenes, productos]);

  useEffect(() => {
    if (!form.id_producto) return;
    api.productoDetalle(form.id_producto).then(setProdDetalle).catch(() => setProdDetalle(null));
  }, [form.id_producto]);

  const stockOrigen = Number(
    prodDetalle?.stock_por_almacen?.find((s) => String(s.id_almacen) === String(form.id_almacen_origen))?.stock_actual ?? 0
  );

  function handlePreConfirm(e) {
    e.preventDefault();
    setToast(null);
    if (!form.id_almacen_origen || !form.id_almacen_destino || !form.id_producto || !(Number(form.cantidad) > 0)) {
      setToast({ type: 'err', message: 'msj2: Completa origen, destino, producto y cantidad válida.' });
      return;
    }
    if (form.id_almacen_origen === form.id_almacen_destino) {
      setToast({ type: 'err', message: 'msj2: El almacén origen y destino deben ser distintos.' });
      return;
    }
    setConfirmOpen(true);
  }

  async function handleConfirmarTraspaso() {
    setBusy(true);
    setToast(null);
    try {
      const res = await api.inventario.registrarTraspaso({
        id_almacen_origen: Number(form.id_almacen_origen),
        id_almacen_destino: Number(form.id_almacen_destino),
        id_producto: Number(form.id_producto),
        cantidad: Number(form.cantidad),
        observaciones: form.observaciones,
      });
      setConfirmOpen(false);
      setToast({ type: 'ok', message: `${res.folio}: ${res.mensaje}` });
      setForm((f) => ({ ...f, cantidad: '', observaciones: '' }));
      await Promise.all([cargarTraspasos(), onChanged()]);
      const d = await api.productoDetalle(form.id_producto);
      setProdDetalle(d);
    } catch (err) {
      setConfirmOpen(false);
      setToast({ type: 'err', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  const almOrigName = almacenes.find((a) => String(a.id_almacen) === String(form.id_almacen_origen))?.nombre || '';
  const almDestName = almacenes.find((a) => String(a.id_almacen) === String(form.id_almacen_destino))?.nombre || '';
  const prodSel = productos.find((p) => String(p.id_producto) === String(form.id_producto));

  return (
    <>
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Nuevo traspaso entre almacenes (MI-CU7)</h2>
            <div className="main-card-sub">Aplica PEPS si el producto maneja lotes y registra movimiento dual en Kardex</div>
          </div>
          <span className="badge blue">Disponible en origen: {stockOrigen}</span>
        </div>
        <div className="main-card-body">
          <form className="form-grid" onSubmit={handlePreConfirm}>
            <div className="field">
              <label>Almacén origen</label>
              <select value={form.id_almacen_origen} onChange={(e) => setForm({ ...form, id_almacen_origen: e.target.value })}>
                {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Almacén destino</label>
              <select value={form.id_almacen_destino} onChange={(e) => setForm({ ...form, id_almacen_destino: e.target.value })}>
                {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Producto</label>
              <select value={form.id_producto} onChange={(e) => setForm({ ...form, id_producto: e.target.value })}>
                {productos.filter((p) => p.usa_inventario).map((p) => (
                  <option key={p.id_producto} value={p.id_producto}>{p.sku} · {p.descripcion}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Cantidad *</label>
              <input type="number" step="0.001" min="0.001" required value={form.cantidad} onChange={(e) => setForm({ ...form, cantidad: e.target.value })} />
            </div>
            <div className="field">
              <label>Observaciones</label>
              <input placeholder="Ej. Surtir piso de venta" value={form.observaciones} onChange={(e) => setForm({ ...form, observaciones: e.target.value })} />
            </div>
            <button type="submit" className="btn btn-purple">Aceptar traspaso</button>
          </form>
        </div>
      </section>

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Historial de traspasos</h2>
            <div className="main-card-sub">Traslados completados entre almacenes</div>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Folio</th>
                <th>Fecha</th>
                <th>Producto</th>
                <th>Lote origen</th>
                <th>Origen → Destino</th>
                <th>Cantidad</th>
                <th>Responsable</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {traspasos.map((t, i) => (
                <tr key={`${t.id_traspaso}-${i}`}>
                  <td><strong>{t.folio}</strong></td>
                  <td>{new Date(t.fecha_traspaso).toLocaleString('es-MX')}</td>
                  <td><code>{t.sku}</code> · {t.producto}</td>
                  <td>{t.numero_lote || '—'}</td>
                  <td>{t.almacen_origen} → {t.almacen_destino}</td>
                  <td><strong>{t.cantidad}</strong></td>
                  <td>{t.usuario || '—'}</td>
                  <td><span className="badge ok">{t.estado}</span></td>
                </tr>
              ))}
              {!traspasos.length && (
                <tr><td colSpan={8} style={{ color: 'var(--grey-500)' }}>Sin traspasos registrados aún.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmModal
        open={confirmOpen}
        title="Confirmar traspaso entre almacenes"
        message="Se descontará el inventario del almacén origen y se ingresará en el destino en una transacción ACID:"
        details={[
          { label: 'Origen', value: almOrigName },
          { label: 'Destino', value: almDestName },
          { label: 'Producto', value: prodSel ? `${prodSel.sku} · ${prodSel.descripcion}` : '' },
          { label: 'Cantidad', value: String(form.cantidad) },
        ]}
        confirmLabel="Confirmar traspaso"
        loading={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmarTraspaso}
      />
    </>
  );
}
