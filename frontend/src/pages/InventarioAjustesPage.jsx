import React, { useEffect, useState } from 'react';
import { api } from '../api.js';
import ToastBanner from '../components/ToastBanner.jsx';
import { ConfirmModal } from '../components/Modal.jsx';

const TIPOS = [
  ['ENTRADA', 'Entrada manual'],
  ['SALIDA', 'Salida manual'],
  ['CONTEO_FISICO', 'Conteo físico (establecer existencia exacta)'],
  ['MERMA', 'Merma definitiva'],
  ['DANADO_PROVEEDOR', 'Dañado para cambio con proveedor'],
];

export default function InventarioAjustesPage({ productos, almacenes, lotes, onChanged }) {
  const [ajustes, setAjustes] = useState([]);
  const [toast, setToast] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    id_almacen: '',
    id_producto: '',
    tipo_ajuste: 'CONTEO_FISICO',
    id_lote: '',
    cantidad: '',
    motivo: '',
  });
  const [prodDetalle, setProdDetalle] = useState(null);

  async function cargarAjustes() {
    try {
      setAjustes(await api.inventario.ajustes());
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  useEffect(() => {
    cargarAjustes();
  }, []);

  useEffect(() => {
    setForm((f) => ({
      ...f,
      id_almacen: f.id_almacen || String(almacenes[0]?.id_almacen || ''),
      id_producto: f.id_producto || String(productos.find((p) => p.usa_inventario)?.id_producto || ''),
    }));
  }, [almacenes, productos]);

  useEffect(() => {
    if (!form.id_producto) return;
    api.productoDetalle(form.id_producto).then(setProdDetalle).catch(() => setProdDetalle(null));
  }, [form.id_producto]);

  const stockActual = Number(
    prodDetalle?.stock_por_almacen?.find((s) => String(s.id_almacen) === String(form.id_almacen))?.stock_actual ?? 0
  );

  const lotesProducto = lotes.filter(
    (l) =>
      String(l.id_producto) === String(form.id_producto) &&
      String(l.id_almacen) === String(form.id_almacen) &&
      Number(l.cantidad_restante) > 0
  );

  function calcularNuevo() {
    const qty = Number(form.cantidad || 0);
    if (form.tipo_ajuste === 'CONTEO_FISICO') return qty;
    if (form.tipo_ajuste === 'ENTRADA') return stockActual + qty;
    return stockActual - qty;
  }

  function handlePreConfirm(e) {
    e.preventDefault();
    setToast(null);
    if (!form.motivo.trim() || form.cantidad === '') {
      setToast({ type: 'err', message: 'msj2: Captura la cantidad y el motivo obligatorio del ajuste.' });
      return;
    }
    setConfirmOpen(true);
  }

  async function handleConfirmarAjuste() {
    setBusy(true);
    setToast(null);
    try {
      const res = await api.inventario.registrarAjuste({
        id_almacen: Number(form.id_almacen),
        id_producto: Number(form.id_producto),
        tipo_ajuste: form.tipo_ajuste,
        id_lote: form.id_lote ? Number(form.id_lote) : null,
        cantidad: Number(form.cantidad),
        motivo: form.motivo.trim(),
      });
      setConfirmOpen(false);
      setToast({ type: res.alerta_minimo ? 'warn' : 'ok', message: `${res.folio}: ${res.mensaje}` });
      setForm((f) => ({ ...f, cantidad: '', motivo: '', id_lote: '' }));
      await Promise.all([cargarAjustes(), onChanged()]);
      const d = await api.productoDetalle(form.id_producto);
      setProdDetalle(d);
    } catch (err) {
      setConfirmOpen(false);
      setToast({ type: 'err', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  const prodSel = productos.find((p) => String(p.id_producto) === String(form.id_producto));

  return (
    <>
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Ajuste manual / Conteo físico (MI-CU2)</h2>
            <div className="main-card-sub">Exclusivo de Administrador · Exige motivo obligatorio y genera folio auditable</div>
          </div>
          <span className="badge purple">Existencia teórica actual: {stockActual}</span>
        </div>

        <div className="main-card-body">
          <form className="form-grid" onSubmit={handlePreConfirm}>
            <div className="field">
              <label>Almacén</label>
              <select value={form.id_almacen} onChange={(e) => setForm({ ...form, id_almacen: e.target.value, id_lote: '' })}>
                {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Producto</label>
              <select value={form.id_producto} onChange={(e) => setForm({ ...form, id_producto: e.target.value, id_lote: '' })}>
                {productos.filter((p) => p.usa_inventario).map((p) => (
                  <option key={p.id_producto} value={p.id_producto}>{p.sku} · {p.descripcion}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Tipo de ajuste</label>
              <select value={form.tipo_ajuste} onChange={(e) => setForm({ ...form, tipo_ajuste: e.target.value })}>
                {TIPOS.map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
              </select>
            </div>
            {lotesProducto.length > 0 && (
              <div className="field">
                <label>Lote afectado (opcional)</label>
                <select value={form.id_lote} onChange={(e) => setForm({ ...form, id_lote: e.target.value })}>
                  <option value="">Sin especificar lote</option>
                  {lotesProducto.map((l) => (
                    <option key={l.id_lote} value={l.id_lote}>
                      {l.numero_lote} (Rest: {l.cantidad_restante})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="field">
              <label>{form.tipo_ajuste === 'CONTEO_FISICO' ? 'Nueva existencia física *' : 'Cantidad *'}</label>
              <input
                type="number"
                step="0.001"
                min={form.tipo_ajuste === 'CONTEO_FISICO' ? '0' : '0.001'}
                required
                value={form.cantidad}
                onChange={(e) => setForm({ ...form, cantidad: e.target.value })}
              />
            </div>
            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label>Motivo obligatorio (MI-RN4) *</label>
              <input
                required
                placeholder="Ej. Conteo físico mensual o merma por empaque roto"
                value={form.motivo}
                onChange={(e) => setForm({ ...form, motivo: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-purple">Aceptar ajuste</button>
          </form>
        </div>
      </section>

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Historial de ajustes aplicados</h2>
            <div className="main-card-sub">Folios AJ-* registrados con trazabilidad completa en Kardex</div>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Folio</th>
                <th>Fecha</th>
                <th>Almacén</th>
                <th>Producto</th>
                <th>Tipo</th>
                <th>Antes → Nuevo</th>
                <th>Admin</th>
                <th>Motivo</th>
              </tr>
            </thead>
            <tbody>
              {ajustes.map((aj, idx) => (
                <tr key={`${aj.id_ajuste}-${idx}`}>
                  <td><strong>{aj.folio}</strong></td>
                  <td>{new Date(aj.fecha_ajuste).toLocaleString('es-MX')}</td>
                  <td>{aj.almacen}</td>
                  <td><code>{aj.sku}</code> · {aj.producto}</td>
                  <td><span className="badge blue">{aj.tipo_ajuste}</span></td>
                  <td>{aj.existencia_anterior} → <strong>{aj.existencia_nueva}</strong></td>
                  <td>{aj.usuario_admin || '—'}</td>
                  <td>{aj.motivo}</td>
                </tr>
              ))}
              {!ajustes.length && (
                <tr><td colSpan={8} style={{ color: 'var(--grey-500)' }}>Sin ajustes registrados.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <ConfirmModal
        open={confirmOpen}
        title="Confirmar ajuste de inventario"
        message="Verifica el impacto cuantitativo antes de escribir en la bitácora inmutable (Kardex):"
        details={[
          { label: 'Producto', value: prodSel ? `${prodSel.sku} · ${prodSel.descripcion}` : '' },
          { label: 'Tipo', value: form.tipo_ajuste },
          { label: 'Existencia actual', value: String(stockActual) },
          { label: 'Existencia resultante', value: String(calcularNuevo()) },
        ]}
        confirmLabel="Confirmar y aplicar"
        loading={busy}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmarAjuste}
      />
    </>
  );
}
