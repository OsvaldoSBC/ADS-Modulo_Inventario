import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './context/AuthContext.jsx';
import LoginPage from './components/LoginPage.jsx';
import BerryLayout from './components/BerryLayout.jsx';
import ToastBanner from './components/ToastBanner.jsx';

import { POS_MODULES } from './modulesRegistry.js';
import InventarioModule, { INVENTARIO_TABS_META } from './InventarioModule.jsx';
import IntegracionPage from './pages/IntegracionPage.jsx';
import ModuleSlotPage from './pages/ModuleSlotPage.jsx';

export default function App() {
  const { user, loading } = useAuth();
  const [activeModule, setActiveModule] = useState('inventario');
  const [tab, setTab] = useState('resumen');
  const [searchQuery, setSearchQuery] = useState('');
  const [globalError, setGlobalError] = useState('');

  const [health, setHealth] = useState(null);
  const [resumen, setResumen] = useState({
    total_productos: 0,
    valor_inventario: 0,
    bajo_minimo: 0,
    alertas_pendientes: 0,
    lotes_por_vencer: 0,
    por_almacen: [],
    por_departamento: [],
  });
  const [catalogos, setCatalogos] = useState({ departamentos: [], unidades: [], proveedores: [] });
  const [productos, setProductos] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [lotes, setLotes] = useState([]);
  const [alertas, setAlertas] = useState([]);
  const [usuarios, setUsuarios] = useState([]);

  const cargarBase = useCallback(async () => {
    if (!user) return;
    try {
      setGlobalError('');
      const [h, res, cat, prods, alms, lots, alrs, usrs] = await Promise.all([
        api.health(),
        api.inventario.resumen(),
        api.catalogos(),
        api.productos(),
        api.inventario.almacenes(),
        api.inventario.lotes(),
        api.inventario.alertas(),
        api.integracion.usuarios(),
      ]);
      setHealth(h);
      setResumen(res);
      setCatalogos(cat);
      setProductos(prods);
      setAlmacenes(alms);
      setLotes(lots);
      setAlertas(alrs);
      setUsuarios(usrs);
    } catch (err) {
      setGlobalError(err.message);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setActiveModule('inventario');
      setTab('resumen');
      cargarBase();
    }
  }, [user, cargarBase]);

  if (loading) {
    return (
      <div className="login-shell">
        <div style={{ color: 'var(--grey-600)', fontWeight: 500 }}>Cargando sesión...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const currentMod = POS_MODULES.find((m) => m.id === activeModule) || POS_MODULES[1];
  const [invTitle, invSub] = INVENTARIO_TABS_META[tab] || INVENTARIO_TABS_META.resumen;
  const pageTitle =
    activeModule === 'inventario'
      ? invTitle
      : activeModule === 'integracion'
      ? 'Integración'
      : currentMod.label;
  const pageSub =
    activeModule === 'inventario'
      ? invSub
      : activeModule === 'integracion'
      ? 'Tablas puente y verificación referencial entre módulos'
      : currentMod.subtitle;
  const alertasPendientesList = alertas.filter((a) => !a.atendida);

  function renderActiveModule() {
    if (activeModule === 'inventario') {
      return (
        <InventarioModule
          activeTab={tab}
          onSelectTab={setTab}
          searchQuery={searchQuery}
          sharedState={{ resumen, catalogos, productos, almacenes, lotes, alertas, usuarios }}
          onReloadBase={cargarBase}
        />
      );
    }
    if (activeModule === 'integracion') {
      return <IntegracionPage />;
    }
    if (currentMod.component && typeof currentMod.component === 'function') {
      const ExternalComponent = currentMod.component;
      return <ExternalComponent user={user} onSelectModule={setActiveModule} />;
    }
    return <ModuleSlotPage moduleDef={currentMod} onSelectModule={setActiveModule} />;
  }

  return (
    <BerryLayout
      modules={POS_MODULES}
      activeModule={activeModule}
      onSelectModule={setActiveModule}
      activeTab={tab}
      onSelectTab={setTab}
      pageTitle={pageTitle}
      pageSub={pageSub}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      alertasPendientes={resumen.alertas_pendientes}
      alertasRecientes={alertasPendientesList}
      health={health}
    >
      {globalError && <ToastBanner toast={{ type: 'err', message: globalError }} onClose={() => setGlobalError('')} />}
      {renderActiveModule()}
    </BerryLayout>
  );
}
