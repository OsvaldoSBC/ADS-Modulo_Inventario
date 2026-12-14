import React from 'react';
import {
  IconCurrencyDollar,
  IconPackages,
  IconAlertTriangle,
  IconBellRinging,
  IconArrowRight,
  IconTrendingUp,
} from '@tabler/icons-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function DashboardPage({ resumen, alertas, onNavigate }) {
  const { can } = useAuth();
  const esEmpleado = !can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA');

  const maxUnidades = Math.max(
    1,
    ...(resumen.por_departamento || []).map((d) => Number(d.unidades || 0))
  );

  return (
    <>
      <div className="berry-kpi-grid">
        {/* EarningCard Berry (Morada) */}
        <div className="berry-hero-card purple">
          <div className="hero-card-content">
            <div className="hero-top">
              <div className="hero-avatar">
                {esEmpleado ? <IconPackages size={24} /> : <IconCurrencyDollar size={24} />}
              </div>
              <span className="badge" style={{ background: 'rgba(255,255,255,0.18)', color: '#fff' }}>
                {esEmpleado ? 'Operación' : 'Fórmula F7'}
              </span>
            </div>
            <div className="hero-value">
              {esEmpleado
                ? `${(resumen.por_almacen || []).length} almacenes`
                : `$${Number(resumen.valor_inventario || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`}
            </div>
            <div className="hero-label">
              {esEmpleado ? 'Almacenes disponibles en sucursal' : 'Valor del inventario vigente'}
            </div>
          </div>
        </div>

        {/* TotalOrderCard Berry (Azul + sparkline SVG) */}
        <div className="berry-hero-card blue">
          <div className="hero-card-content">
            <div className="hero-top">
              <div className="hero-avatar">
                <IconPackages size={24} />
              </div>
              <svg width="86" height="32" viewBox="0 0 86 32" fill="none" aria-hidden="true">
                <path
                  d="M2 24 C14 24, 18 10, 30 14 C42 18, 48 6, 60 11 C70 15, 76 5, 84 8"
                  stroke="rgba(255,255,255,0.9)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
            </div>
            <div className="hero-value">{resumen.total_productos}</div>
            <div className="hero-label">Productos activos en catálogo</div>
          </div>
        </div>

        {/* Columna derecha: dos tarjetas horizontales compactas Berry */}
        <div className="berry-side-stack">
          <div className="berry-mini-card blue">
            <div className="mini-icon-box">
              <IconAlertTriangle size={22} />
            </div>
            <div className="mini-meta">
              <div className="mini-val">{resumen.bajo_minimo}</div>
              <div className="mini-lbl">Productos bajo stock mínimo</div>
            </div>
          </div>

          <div className="berry-mini-card white">
            <div className="mini-icon-box">
              <IconBellRinging size={22} />
            </div>
            <div className="mini-meta">
              <div className="mini-val" style={{ color: resumen.alertas_pendientes > 0 ? 'var(--error-dark)' : 'var(--success-text)' }}>
                {resumen.alertas_pendientes}
              </div>
              <div className="mini-lbl">Alertas activas ({resumen.lotes_por_vencer} lote(s) por vencer)</div>
            </div>
          </div>
        </div>
      </div>

      <div className="dash-two-col">
        {/* Distribución por departamento y almacén */}
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Distribución de inventario</h2>
              <div className="main-card-sub">Unidades vigentes por departamento y almacén</div>
            </div>
            <span className="badge purple">
              <IconTrendingUp size={13} /> Tiempo real
            </span>
          </div>
          <div className="main-card-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {(resumen.por_departamento || []).map((d) => {
                const pct = Math.round((Number(d.unidades) / maxUnidades) * 100);
                return (
                  <div key={d.departamento}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 5 }}>
                      <strong style={{ color: 'var(--grey-900)' }}>{d.departamento}</strong>
                      <span style={{ color: 'var(--grey-600)' }}>
                        <strong>{d.unidades}</strong> u.
                        {!esEmpleado && d.valor !== undefined && ` · $${Number(d.valor).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`}
                      </span>
                    </div>
                    <div style={{ height: 9, borderRadius: 999, background: 'var(--grey-100)', overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${Math.max(pct, 6)}%`,
                          height: '100%',
                          borderRadius: 999,
                          background: 'linear-gradient(90deg, var(--purple-dark), var(--blue-dark))',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              {!(resumen.por_departamento || []).length && (
                <div style={{ color: 'var(--grey-500)' }}>Sin existencias registradas.</div>
              )}
            </div>

            <div className="ref-strip" style={{ marginTop: 18, marginBottom: 0 }}>
              {(resumen.por_almacen || []).map((a) => (
                <div key={a.almacen}>
                  <div className="ref-item-lbl">{a.almacen}</div>
                  <div className="ref-item-val">
                    {a.unidades} u.
                    {!esEmpleado && a.valor !== undefined && (
                      <span style={{ fontSize: 12, fontWeight: 500, color: 'var(--grey-500)', marginLeft: 6 }}>
                        (${Number(a.valor).toLocaleString('es-MX', { minimumFractionDigits: 2 })})
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Alertas recientes + accesos directos */}
        <section className="main-card">
          <div className="main-card-header">
            <div>
              <h2>Alertas recientes (MI-CU9)</h2>
              <div className="main-card-sub">Stock mínimo y caducidades &lt; 30 días</div>
            </div>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => onNavigate('alertas')}>
              Ir a alertas <IconArrowRight size={14} />
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tipo</th>
                  <th>Almacén</th>
                  <th>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {alertas.slice(0, 5).map((a) => (
                  <tr key={a.id_alerta}>
                    <td>
                      <span className={`badge ${a.tipo_alerta === 'STOCK_MINIMO' ? 'warn' : 'err'}`}>
                        {a.tipo_alerta}
                      </span>
                    </td>
                    <td>{a.almacen}</td>
                    <td style={{ whiteSpace: 'normal', fontSize: 12.5 }}>{a.mensaje}</td>
                  </tr>
                ))}
                {!alertas.length && (
                  <tr>
                    <td colSpan={3} style={{ color: 'var(--grey-500)' }}>
                      msj9: No hay alertas activas actualmente.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div style={{ padding: '14px 20px', borderTop: '1px solid var(--grey-200)', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-purple btn-sm" onClick={() => onNavigate('stock')}>
              Ver existencias y entradas
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onNavigate('lotes')}>
              Lotes PEPS
            </button>
          </div>
        </section>
      </div>
    </>
  );
}
