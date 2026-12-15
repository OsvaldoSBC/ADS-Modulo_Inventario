import React, { useState } from 'react';
import { IconCurrencyDollar, IconCheck } from '@tabler/icons-react';
import { api } from '../../api.js';
import ToastBanner from '../../components/ToastBanner.jsx';

export default function ProductoMasivoPage({ catalogos, onChanged }) {
  const [form, setForm] = useState({
    criterio: 'DEPARTAMENTO',
    id_criterio: '',
    campo: 'SOLO_VENTA',
    tipo_ajuste: 'INCREMENTO_PCT',
    valor: '10',
    aplicar_redondeo: true,
    motivo: '',
    pin_admin: '',
  });
  const [preview, setPreview] = useState(null);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  const opcionesCriterio =
    form.criterio === 'PROVEEDOR'
      ? (catalogos.proveedores || []).map((p) => ({ id: p.id_proveedor, nombre: p.nombre_comercial }))
      : (catalogos.departamentos || []).map((d) => ({ id: d.id_departamento, nombre: d.nombre }));

  const criterioId = form.id_criterio || String(opcionesCriterio[0]?.id || '');

  async function calcularPreview(e) {
    e.preventDefault();
    setBusy(true);
    setToast(null);
    try {
      const res = await api.producto.masivoPreview({ ...form, id_criterio: Number(criterioId) });
      setPreview(res);
      if (res.mensaje) {
        setToast({ type: res.requiere_pin ? 'warn' : 'ok', message: res.mensaje });
      }
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function aplicar() {
    setBusy(true);
    setToast(null);
    try {
      const res = await api.producto.masivoAplicar({ ...form, id_criterio: Number(criterioId) });
      setToast({ type: 'ok', message: `${res.mensaje} (${res.actualizados} artículo(s) actualizados).` });
      setPreview(null);
      setForm((f) => ({ ...f, motivo: '', pin_admin: '' }));
      onChanged?.();
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Actualización masiva de precios</h2>
            <div className="main-card-sub">Vista previa Antes vs. Después con motivo obligatorio y bitácora inmutable</div>
          </div>
          <span className="badge purple">
            <IconCurrencyDollar size={13} /> MP-CU18
          </span>
        </div>

        <div className="main-card-body">
          <form onSubmit={calcularPreview} className="form-grid">
            <div className="field">
              <label htmlFor="mas-criterio">Filtrar por</label>
              <select
                id="mas-criterio"
                value={form.criterio}
                onChange={(e) => {
                  setForm({ ...form, criterio: e.target.value, id_criterio: '' });
                  setPreview(null);
                }}
              >
                <option value="DEPARTAMENTO">Departamento</option>
                <option value="PROVEEDOR">Proveedor principal</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="mas-id">{form.criterio === 'PROVEEDOR' ? 'Proveedor' : 'Departamento'}</label>
              <select
                id="mas-id"
                value={criterioId}
                onChange={(e) => {
                  setForm({ ...form, id_criterio: e.target.value });
                  setPreview(null);
                }}
              >
                {opcionesCriterio.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="mas-campo">Campo a afectar</label>
              <select
                id="mas-campo"
                value={form.campo}
                onChange={(e) => setForm({ ...form, campo: e.target.value })}
              >
                <option value="SOLO_VENTA">Solo precio venta</option>
                <option value="COSTO_Y_VENTA">Precio costo y recalcular venta</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="mas-tipo">Tipo de ajuste</label>
              <select
                id="mas-tipo"
                value={form.tipo_ajuste}
                onChange={(e) => setForm({ ...form, tipo_ajuste: e.target.value })}
              >
                <option value="INCREMENTO_PCT">Incremento porcentual (%)</option>
                <option value="DECREMENTO_PCT">Decremento porcentual (%)</option>
                <option value="MONTO_FIJO">Monto fijo ($)</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="mas-valor">Valor del ajuste *</label>
              <input
                id="mas-valor"
                type="number"
                step="0.01"
                required
                value={form.valor}
                onChange={(e) => setForm({ ...form, valor: e.target.value })}
              />
            </div>

            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="mas-motivo">Motivo obligatorio (MP-RN11) *</label>
              <input
                id="mas-motivo"
                required
                value={form.motivo}
                onChange={(e) => setForm({ ...form, motivo: e.target.value })}
                placeholder="Ej. Actualización de lista de precios por proveedor"
              />
            </div>

            <div className="field" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <input
                id="mas-red"
                type="checkbox"
                checked={form.aplicar_redondeo}
                onChange={(e) => setForm({ ...form, aplicar_redondeo: e.target.checked })}
                style={{ width: 'auto' }}
              />
              <label htmlFor="mas-red" style={{ margin: 0 }}>Aplicar redondeo configurado</label>
            </div>

            <div className="field">
              <button type="submit" className="btn btn-purple" disabled={busy}>
                Calcular vista previa
              </button>
            </div>
          </form>
        </div>
      </section>

      {preview && (
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Comparativa Antes vs. Después</h2>
              <div className="main-card-sub">{preview.items.length} artículo(s) incluidos</div>
            </div>
            {preview.items.length > 0 && (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                {preview.requiere_pin && (
                  <input
                    type="password"
                    value={form.pin_admin}
                    onChange={(e) => setForm({ ...form, pin_admin: e.target.value })}
                    placeholder="PIN Admin requerido"
                    style={{
                      padding: '7px 10px',
                      borderRadius: 8,
                      border: '1px solid var(--error-main)',
                      background: 'var(--grey-50)',
                      color: 'var(--grey-900)',
                    }}
                  />
                )}
                <button type="button" className="btn btn-purple btn-sm" onClick={aplicar} disabled={busy}>
                  <IconCheck size={15} /> Aplicar cambios
                </button>
              </div>
            )}
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Producto</th>
                  <th>Costo Anterior → Nuevo</th>
                  <th>Venta Anterior → Nueva</th>
                  <th>Margen resultante</th>
                </tr>
              </thead>
              <tbody>
                {preview.items.map((it) => (
                  <tr key={it.id_producto}>
                    <td><code>{it.sku}</code></td>
                    <td>
                      <strong>{it.descripcion}</strong>
                      {it.bajo_costo && (
                        <span className="badge err" style={{ marginLeft: 6 }}>Bajo costo</span>
                      )}
                    </td>
                    <td>
                      ${it.costo_anterior.toFixed(2)} → <strong>${it.costo_nuevo.toFixed(2)}</strong>
                    </td>
                    <td>
                      ${it.precio_anterior.toFixed(2)} → <strong>${it.precio_nuevo.toFixed(2)}</strong>
                    </td>
                    <td>{it.margen_resultante.toFixed(2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}
