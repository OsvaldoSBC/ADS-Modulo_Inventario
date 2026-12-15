import React, { useEffect, useState } from 'react';
import { IconShieldCheck, IconRefresh } from '@tabler/icons-react';
import { api } from '../api.js';
import ToastBanner from '../components/ToastBanner.jsx';

export default function IntegracionPage() {
  const [sucursales, setSucursales] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [turnos, setTurnos] = useState([]);
  const [integridad, setIntegridad] = useState([]);
  const [toast, setToast] = useState(null);

  async function cargar() {
    try {
      const [s, u, v, t, i] = await Promise.all([
        api.integracion.sucursales(),
        api.integracion.usuarios(),
        api.integracion.ventas(),
        api.integracion.turnos(),
        api.integracion.integridad(),
      ]);
      setSucursales(s);
      setUsuarios(u);
      setVentas(v);
      setTurnos(t);
      setIntegridad(i);
    } catch (err) {
      setToast({ type: 'err', message: err.message });
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  const totalHuerfanos = integridad.reduce((acc, r) => acc + Number(r.huerfanos), 0);

  return (
    <>
      <ToastBanner toast={toast} onClose={() => setToast(null)} />

      <section className="main-card">
        <div className="main-card-header">
          <div>
            <h2>Verificación de integridad referencial hacia int_*</h2>
            <div className="main-card-sub">Ejecución en vivo de verificación cruzada (sin llaves foráneas hacia módulos ajenos)</div>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className={`badge ${totalHuerfanos === 0 ? 'ok' : 'err'}`}>
              <IconShieldCheck size={15} /> {totalHuerfanos === 0 ? 'Íntegro (0 huérfanos)' : `${totalHuerfanos} huérfano(s)`}
            </span>
            <button type="button" className="btn btn-soft btn-sm" onClick={cargar}>
              <IconRefresh size={15} /> Re-verificar
            </button>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Referencia cruzada</th><th>Registros huérfanos</th><th>Estado</th></tr>
            </thead>
            <tbody>
              {integridad.map((r) => (
                <tr key={r.referencia}>
                  <td><code>{r.referencia}</code></td>
                  <td><strong>{r.huerfanos}</strong></td>
                  <td>{r.huerfanos === 0 ? <span className="badge ok">OK</span> : <span className="badge err">Inconsistente</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="dash-two-col">
        <section className="main-card">
          <div className="main-card-header"><h2>Sucursales (int_sucursal)</h2></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Código</th><th>Nombre</th><th>Matriz</th></tr></thead>
              <tbody>
                {sucursales.map((s) => (
                  <tr key={s.id_sucursal}><td>{s.id_sucursal}</td><td><code>{s.codigo}</code></td><td>{s.nombre}</td><td>{s.es_matriz ? 'Sí' : 'No'}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="main-card">
          <div className="main-card-header"><h2>Usuarios (int_usuario)</h2></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>ID</th><th>Usuario</th><th>Nombre</th><th>Rol</th></tr></thead>
              <tbody>
                {usuarios.map((u) => (
                  <tr key={u.id_usuario}><td>{u.id_usuario}</td><td><code>{u.username}</code></td><td>{u.nombre_completo}</td><td><span className="badge purple">{u.rol}</span></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section className="main-card">
        <div className="main-card-header"><h2>Ventas externas (int_venta) y Turnos (int_caja_turno)</h2></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Folio</th><th>Fecha</th><th>Tipo</th><th>Estado</th><th>Total</th></tr></thead>
            <tbody>
              {ventas.map((v) => (
                <tr key={v.id_venta}>
                  <td><strong>{v.folio}</strong></td>
                  <td>{new Date(v.fecha_hora).toLocaleString('es-MX')}</td>
                  <td>{v.tipo_venta}</td>
                  <td><span className={`badge ${v.estado === 'COMPLETADA' ? 'ok' : 'err'}`}>{v.estado}</span></td>
                  <td>${Number(v.total).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
