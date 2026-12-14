import React, { useEffect, useState } from 'react';
import { IconRefresh, IconCheck } from '@tabler/icons-react';
import { api } from '../api.js';
import ToastBanner from '../components/ToastBanner.jsx';

export default function InventarioAlertasPage({ almacenes, onChanged }) {
  const [tipo, setTipo] = useState('TODAS');
  const [idAlmacen, setIdAlmacen] = useState('');
  const [alertas, setAlertas] = useState([]);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);

  async function cargar() {
    try {
      const rows = await api.inventario.alertas({ tipo, id_almacen: idAlmacen });
      setAlertas(rows);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  useEffect(() => {
    cargar();
  }, [tipo, idAlmacen]);

  async function handleSincronizar() {
    setBusy(true);
    setToast(null);
    try {
      const res = await api.inventario.sincronizarAlertas();
      setToast({ type: 'ok', message: res.mensaje });
      await Promise.all([cargar(), onChanged()]);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleAtender(id) {
    setToast(null);
    try {
      await api.inventario.atenderAlerta(id);
      await Promise.all([cargar(), onChanged()]);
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
            <h2>Monitor preventivo de alertas (MI-CU9 / MI-RN5 / MI-RN6)</h2>
            <div className="main-card-sub">Detecta stock bajo mínimo (msj4), lotes por vencer &lt; 30 días (msj5) y caducados (msj6)</div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--grey-300)' }}>
              <option value="TODAS">Todas las alertas</option>
              <option value="STOCK_MINIMO">Stock mínimo (msj4)</option>
              <option value="PROXIMO_CADUCAR">Próximos a caducar &lt; 30d (msj5)</option>
              <option value="LOTE_CADUCADO">Lotes caducados (msj6)</option>
            </select>
            <select value={idAlmacen} onChange={(e) => setIdAlmacen(e.target.value)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--grey-300)' }}>
              <option value="">Todos los almacenes</option>
              {almacenes.map((a) => <option key={a.id_almacen} value={a.id_almacen}>{a.nombre}</option>)}
            </select>
            <button type="button" className="btn btn-purple btn-sm" onClick={handleSincronizar} disabled={busy}>
              <IconRefresh size={16} /> Actualizar alertas
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Producto</th>
                <th>Almacén</th>
                <th>Lote / Caducidad</th>
                <th>Mensaje</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {alertas.map((a) => (
                <tr key={a.id_alerta}>
                  <td>
                    <span className={`badge ${a.tipo_alerta === 'STOCK_MINIMO' ? 'warn' : 'err'}`}>
                      {a.tipo_alerta}
                    </span>
                  </td>
                  <td><code>{a.sku}</code> · {a.producto}</td>
                  <td>{a.almacen}</td>
                  <td>
                    {a.numero_lote ? (
                      <>
                        <strong>{a.numero_lote}</strong>
                        <div style={{ fontSize: 11.5, color: 'var(--grey-500)' }}>
                          {a.fecha_caducidad ? new Date(a.fecha_caducidad).toLocaleDateString('es-MX') : ''}
                        </div>
                      </>
                    ) : '—'}
                  </td>
                  <td style={{ whiteSpace: 'normal', minWidth: 220 }}>{a.mensaje}</td>
                  <td>
                    {a.atendida ? <span className="badge ok">Atendida</span> : <span className="badge warn">Pendiente</span>}
                  </td>
                  <td>
                    {!a.atendida ? (
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => handleAtender(a.id_alerta)}>
                        <IconCheck size={15} /> Marcar atendida
                      </button>
                    ) : '—'}
                  </td>
                </tr>
              ))}
              {!alertas.length && (
                <tr><td colSpan={7} style={{ color: 'var(--grey-500)' }}>msj9: No hay alertas registradas para este filtro.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
