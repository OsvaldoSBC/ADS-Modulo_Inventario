import React, { useState } from 'react';
import {
  IconLayoutDashboard,
  IconPackages,
  IconAdjustmentsHorizontal,
  IconCalendarTime,
  IconArrowsExchange,
  IconReportMoney,
  IconClipboardList,
  IconBell,
  IconPlugConnected,
  IconMenu2,
  IconSearch,
  IconX,
  IconLogout,
  IconChevronRight,
} from '@tabler/icons-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function BerryLayout({
  activeTab,
  onSelectTab,
  pageTitle,
  pageSub,
  searchQuery,
  onSearchChange,
  alertasPendientes = 0,
  alertasRecientes = [],
  health,
  children,
}) {
  const { user, logout, can } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const groups = [
    {
      title: 'Panel Principal',
      items: [{ id: 'resumen', label: 'Resumen', icon: IconLayoutDashboard, show: true }],
    },
    {
      title: 'Operación de Inventario',
      items: [
        { id: 'stock', label: 'Existencias y Entradas', icon: IconPackages, show: true },
        { id: 'ajustes', label: 'Ajustes y Conteo', icon: IconAdjustmentsHorizontal, show: can('ADMINISTRADOR') },
        { id: 'lotes', label: 'Lotes y Caducidad', icon: IconCalendarTime, show: true },
        { id: 'traspasos', label: 'Traspasos', icon: IconArrowsExchange, show: can('ADMINISTRADOR') },
      ],
    },
    {
      title: 'Reportes y Auditoría',
      items: [
        { id: 'valuado', label: 'Reporte Valuado', icon: IconReportMoney, show: can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') },
        { id: 'kardex', label: 'Movimientos y Kardex', icon: IconClipboardList, show: can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') },
        { id: 'alertas', label: 'Monitor de Alertas', icon: IconBell, badge: alertasPendientes, show: true },
      ],
    },
    {
      title: 'Sistema',
      items: [{ id: 'integracion', label: 'Integración (int_*)', icon: IconPlugConnected, show: true }],
    },
  ];

  const initials = (user?.nombre_completo || 'U')
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();

  return (
    <div className="berry-root">
      <header className="berry-topbar">
        <div className="topbar-left">
          <div className="brand-box">
            <div className="brand-logo">A</div>
            <div>
              <div className="brand-name">Abarrotec</div>
              <div className="brand-tag">Módulo de Inventario</div>
            </div>
          </div>

          <button
            type="button"
            className="berry-icon-btn"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Alternar menú"
          >
            <IconMenu2 size={20} />
          </button>

          <div className="topbar-search">
            <IconSearch size={17} style={{ color: 'var(--grey-500)', flexShrink: 0 }} />
            <input
              type="text"
              placeholder="Buscar SKU, descripción o código (%)..."
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (activeTab !== 'stock' && e.target.value.trim()) {
                  onSelectTab('stock');
                }
              }}
            />
            {searchQuery && (
              <button type="button" className="topbar-search-clear" onClick={() => onSearchChange('')}>
                <IconX size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="topbar-right">
          {health && (
            <span className="badge ok" title="Estado de base de datos">
              MySQL {health.mysql_version} · {health.db}
            </span>
          )}

          <div className="notif-wrap">
            <button
              type="button"
              className="berry-icon-btn"
              onClick={() => {
                setNotifOpen((v) => !v);
                setProfileOpen(false);
              }}
              aria-label="Alertas de inventario"
            >
              <IconBell size={20} />
              {alertasPendientes > 0 && <span className="notif-badge">{alertasPendientes}</span>}
            </button>

            {notifOpen && (
              <div className="dropdown-menu">
                <div className="dropdown-head">
                  <strong style={{ fontSize: 13.5 }}>Alertas activas ({alertasPendientes})</strong>
                  <button
                    type="button"
                    className="btn btn-soft btn-sm"
                    onClick={() => {
                      setNotifOpen(false);
                      onSelectTab('alertas');
                    }}
                  >
                    Ver todas
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
                  {alertasRecientes.slice(0, 4).map((a) => (
                    <button
                      key={a.id_alerta}
                      type="button"
                      className="dropdown-item"
                      style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 3 }}
                      onClick={() => {
                        setNotifOpen(false);
                        onSelectTab('alertas');
                      }}
                    >
                      <span className={`badge ${a.tipo_alerta === 'STOCK_MINIMO' ? 'warn' : 'err'}`}>{a.tipo_alerta}</span>
                      <span style={{ fontSize: 12.5, whiteSpace: 'normal', lineHeight: 1.3 }}>{a.mensaje}</span>
                    </button>
                  ))}
                  {!alertasRecientes.length && <div style={{ fontSize: 12.5, color: 'var(--grey-500)', padding: 6 }}>Sin alertas pendientes.</div>}
                </div>
              </div>
            )}
          </div>

          <div className="profile-chip-wrap">
            <button
              type="button"
              className="profile-chip"
              onClick={() => {
                setProfileOpen((v) => !v);
                setNotifOpen(false);
              }}
            >
              <div className="profile-avatar">{initials}</div>
              <div className="profile-meta">
                <div className="profile-name">{user?.nombre_completo}</div>
                <div className="profile-role">{user?.rol}</div>
              </div>
            </button>

            {profileOpen && (
              <div className="dropdown-menu" style={{ width: 240 }}>
                <div className="dropdown-head" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
                  <strong style={{ fontSize: 13.5 }}>{user?.nombre_completo}</strong>
                  <span style={{ fontSize: 12, color: 'var(--grey-500)' }}>@{user?.username} · {user?.rol}</span>
                </div>
                <button
                  type="button"
                  className="dropdown-item danger"
                  onClick={() => {
                    setProfileOpen(false);
                    logout();
                  }}
                >
                  <IconLogout size={17} />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="berry-body">
        <aside className={`berry-sidebar ${sidebarOpen ? '' : 'collapsed'}`}>
          {groups.map((grp) => {
            const visible = grp.items.filter((it) => it.show);
            if (!visible.length) return null;
            return (
              <div key={grp.title} className="nav-group">
                <div className="nav-group-title">{grp.title}</div>
                {visible.map((it) => {
                  const Icon = it.icon;
                  return (
                    <button
                      key={it.id}
                      type="button"
                      className={`nav-btn ${activeTab === it.id ? 'active' : ''}`}
                      onClick={() => onSelectTab(it.id)}
                    >
                      <span className="nav-btn-left">
                        <Icon size={18} stroke={1.8} />
                        <span>{it.label}</span>
                      </span>
                      {it.badge > 0 && <span className="nav-pill">{it.badge}</span>}
                    </button>
                  );
                })}
              </div>
            );
          })}

          <div className="sidebar-info-card">
            <div className="sidebar-info-title">Capa int_* activa</div>
            <div className="sidebar-info-text">
              Este módulo solo consulta datos externos mediante las vistas/tablas <code>int_*</code>.
            </div>
          </div>
        </aside>

        <main className="berry-workspace">
          <div className="workspace-inner">
            <div className="page-header-bar">
              <div>
                <h1>{pageTitle}</h1>
                <div className="page-header-sub">{pageSub}</div>
              </div>
              <div className="breadcrumb-pill">
                <span>Inventario</span>
                <IconChevronRight size={14} />
                <strong style={{ color: 'var(--purple-dark)' }}>{pageTitle}</strong>
              </div>
            </div>

            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
