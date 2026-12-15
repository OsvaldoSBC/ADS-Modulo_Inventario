import React, { useEffect, useState } from 'react';
import { IconSparkles, IconPlus, IconTrash } from '@tabler/icons-react';
import { api } from '../../api.js';
import ToastBanner from '../../components/ToastBanner.jsx';
import { Modal } from '../../components/Modal.jsx';

export default function ProductoPromocionesPage({ productos }) {
  const hoy = new Date().toISOString().slice(0, 10);
  const finDefault = new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);

  const [promos, setPromos] = useState([]);
  const [toast, setToast] = useState(null);
  const [form, setForm] = useState({
    nombre_promocion: '',
    id_producto: '',
    cantidad_desde: '2',
    cantidad_hasta: '10',
    precio_promocional: '',
    fecha_inicio: hoy,
    fecha_fin: finDefault,
    pin_admin: '',
  });
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [confirmDel, setConfirmDel] = useState(null);

  async function cargar() {
    try {
      setPromos(await api.promociones.listar());
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  useEffect(() => {
    if (!form.id_producto && productos.length) {
      setForm((f) => ({ ...f, id_producto: String(productos[0].id_producto) }));
    }
  }, [productos, form.id_producto]);

  const prodSel = productos.find((p) => String(p.id_producto) === String(form.id_producto));

  async function enviar(pinOverride = '') {
    setToast(null);
    try {
      const res = await api.promociones.crear({
        ...form,
        id_producto: Number(form.id_producto),
        pin_admin: pinOverride || form.pin_admin,
      });
      setToast({ type: 'ok', message: res.mensaje });
      setPinModalOpen(false);
      setPinInput('');
      setForm((f) => ({ ...f, nombre_promocion: '', precio_promocional: '', pin_admin: '' }));
      await cargar();
    } catch (err) {
      if (err.code === 'PIN_REQUERIDO') {
        setPinModalOpen(true);
      }
      setToast({ type: 'err', message: err.message });
    }
  }

  async function eliminar() {
    if (!confirmDel) return;
    try {
      const res = await api.promociones.eliminar(confirmDel.id_promocion);
      setToast({ type: 'ok', message: res.mensaje });
      setConfirmDel(null);
      await cargar();
    } catch (err) {
      setToast({ type: 'err', message: err.message });
      setConfirmDel(null);
    }
  }

  return (
    <>
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Nueva promoción</h2>
            <div className="main-card-sub">Descuentos por rango de cantidad y vigencia con validación de margen</div>
          </div>
          <span className="badge purple">
            <IconSparkles size={13} /> MP-CU12
          </span>
        </div>
        <div className="main-card-body">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              enviar();
            }}
            className="form-grid"
          >
            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="pr-nom">Nombre de promoción *</label>
              <input
                id="pr-nom"
                required
                value={form.nombre_promocion}
                onChange={(e) => setForm({ ...form, nombre_promocion: e.target.value })}
                placeholder="Ej. Promo Fin de Semana"
              />
            </div>

            <div className="field" style={{ gridColumn: 'span 2' }}>
              <label htmlFor="pr-prod">Producto *</label>
              <select
                id="pr-prod"
                value={form.id_producto}
                onChange={(e) => setForm({ ...form, id_producto: e.target.value })}
              >
                {productos.filter((p) => p.activo).map((p) => (
                  <option key={p.id_producto} value={p.id_producto}>
                    {p.codigo_barras_principal || p.sku} · {p.descripcion}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="pr-desde">Cantidad desde *</label>
              <input
                id="pr-desde"
                type="number"
                step="0.001"
                required
                value={form.cantidad_desde}
                onChange={(e) => setForm({ ...form, cantidad_desde: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="pr-hasta">Cantidad hasta *</label>
              <input
                id="pr-hasta"
                type="number"
                step="0.001"
                required
                value={form.cantidad_hasta}
                onChange={(e) => setForm({ ...form, cantidad_hasta: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="pr-precio">Precio promocional ($) *</label>
              <input
                id="pr-precio"
                type="number"
                step="0.01"
                required
                value={form.precio_promocional}
                onChange={(e) => setForm({ ...form, precio_promocional: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="pr-ini">Fecha inicio *</label>
              <input
                id="pr-ini"
                type="date"
                required
                value={form.fecha_inicio}
                onChange={(e) => setForm({ ...form, fecha_inicio: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="pr-fin">Fecha fin *</label>
              <input
                id="pr-fin"
                type="date"
                required
                value={form.fecha_fin}
                onChange={(e) => setForm({ ...form, fecha_fin: e.target.value })}
              />
            </div>

            <div className="field">
              <button type="submit" className="btn btn-purple">
                <IconPlus size={16} /> Guardar promoción
              </button>
            </div>
          </form>

          {prodSel && (
            <div className="ref-strip">
              <div>
                <div className="ref-item-lbl">Precio normal</div>
                <div className="ref-item-val">${Number(prodSel.precio_venta).toFixed(2)}</div>
              </div>
              <div>
                <div className="ref-item-lbl">Precio costo</div>
                <div className="ref-item-val">${Number(prodSel.precio_costo ?? 0).toFixed(2)}</div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="main-card">
        <div className="main-card-header">
          <h2>Promociones vigentes</h2>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Promoción</th>
                <th>Código</th>
                <th>Producto</th>
                <th>Rango</th>
                <th>Vigencia</th>
                <th>Precio promo</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {promos.map((pr) => (
                <tr key={pr.id_promocion}>
                  <td><strong style={{ color: 'var(--grey-900)' }}>{pr.nombre_promocion}</strong></td>
                  <td><code>{pr.codigo_barras}</code></td>
                  <td>{pr.producto}</td>
                  <td>{Number(pr.cantidad_desde)} – {Number(pr.cantidad_hasta)}</td>
                  <td>
                    {String(pr.fecha_inicio).slice(0, 10)} → {String(pr.fecha_fin).slice(0, 10)}
                  </td>
                  <td>
                    <strong>${Number(pr.precio_promocional).toFixed(2)}</strong>
                    {Boolean(pr.autorizada_bajo_costo) && (
                      <span className="badge warn" style={{ marginLeft: 6 }}>Bajo costo</span>
                    )}
                  </td>
                  <td>
                    <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmDel(pr)}>
                      <IconTrash size={14} /> Eliminar
                    </button>
                  </td>
                </tr>
              ))}
              {!promos.length && (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 20, color: 'var(--grey-500)' }}>
                    msj9: No se encontraron registros para mostrar.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={pinModalOpen}
        title="Autorización de Administrador"
        onClose={() => setPinModalOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setPinModalOpen(false)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-purple btn-sm" onClick={() => enviar(pinInput)}>
              Autorizar y guardar
            </button>
          </>
        }
      >
        <div className="field">
          <label htmlFor="pr-pin-modal">El precio promocional es menor al costo. Ingrese PIN de Administrador:</label>
          <input
            id="pr-pin-modal"
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder="PIN (ej. 1234)"
          />
        </div>
      </Modal>

      <Modal
        open={Boolean(confirmDel)}
        title="Eliminar promoción"
        onClose={() => setConfirmDel(null)}
        footer={
          <>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setConfirmDel(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-purple btn-sm" onClick={eliminar}>
              Eliminar promoción
            </button>
          </>
        }
      >
        {confirmDel && (
          <p style={{ margin: 0 }}>
            ¿Desea eliminar la promoción <strong>{confirmDel.nombre_promocion}</strong>?
          </p>
        )}
      </Modal>
    </>
  );
}
