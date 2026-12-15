import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './context/AuthContext.jsx';
import LoginPage from './components/LoginPage.jsx';
import BerryLayout from './components/BerryLayout.jsx';
import ToastBanner from './components/ToastBanner.jsx';

import { POS_MODULES } from './modulesRegistry.js';
import ProductoModule, { PRODUCTO_TABS_META, buildProductoSidebarGroups } from './ProductoModule.jsx';
import IntegracionPage from './pages/IntegracionPage.jsx';
import ModuleSlotPage from './pages/ModuleSlotPage.jsx';

export default function App() {
  const { user, loading, can } = useAuth();
  const [activeModule, setActiveModule] = useState('productos');
  const [tab, setTab] = useState('catalogo');
  const [searchQuery, setSearchQuery] = useState('');
  const [globalError, setGlobalError] = useState('');

  const [health, setHealth] = useState(null);
  const [catalogos, setCatalogos] = useState({
    departamentos: [],
    unidades: [],
    impuestos: [],
    proveedores: [],
    almacenes: [],
    cajas: [],
  });
  const [productos, setProductos] = useState([]);

  const cargarBase = useCallback(async () => {
    if (!user) return;
    try {
      setGlobalError('');
      const [h, cat, prods] = await Promise.all([api.health(), api.catalogos(), api.productos()]);
      setHealth(h);
      setCatalogos(cat);
      setProductos(prods);
    } catch (err) {
      setGlobalError(err.message);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setActiveModule('productos');
      setTab('catalogo');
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
    return <LoginPage subtitle="Punto de Venta · Producto" description="Catálogo maestro, tarifas, promociones y etiquetas" />;
  }

  const currentMod = POS_MODULES.find((m) => m.id === activeModule) || POS_MODULES[0];
  const [prodTitle, prodSub] = PRODUCTO_TABS_META[tab] || PRODUCTO_TABS_META.catalogo;

  const pageTitle =
    activeModule === 'productos'
      ? prodTitle
      : activeModule === 'integracion'
      ? 'Integración'
      : currentMod.label;

  const pageSub =
    activeModule === 'productos'
      ? prodSub
      : activeModule === 'integracion'
      ? 'Tablas puente y verificación referencial entre módulos'
      : currentMod.subtitle;

  const sidebarGroups = activeModule === 'productos' ? buildProductoSidebarGroups(can) : [];

  function renderActiveModule() {
    if (activeModule === 'productos') {
      return (
        <ProductoModule
          activeTab={tab}
          onSelectTab={setTab}
          searchQuery={searchQuery}
          sharedCatalogos={catalogos}
          sharedProductos={productos}
          onReloadBase={cargarBase}
        />
      );
    }
    if (activeModule === 'integracion') {
      return <IntegracionPage />;
    }
    return <ModuleSlotPage moduleDef={currentMod} onSelectModule={setActiveModule} />;
  }

  return (
    <BerryLayout
      modules={POS_MODULES}
      activeModule={activeModule}
      onSelectModule={setActiveModule}
      sidebarGroups={sidebarGroups}
      activeTab={tab}
      onSelectTab={setTab}
      pageTitle={pageTitle}
      pageSub={pageSub}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onSearchSubmitTab={() => {
        if (activeModule !== 'productos') setActiveModule('productos');
        if (tab !== 'catalogo') setTab('catalogo');
      }}
      showAlertsBell={false}
      health={health}
    >
      {globalError && <ToastBanner toast={{ type: 'err', message: globalError }} onClose={() => setGlobalError('')} />}
      {renderActiveModule()}
    </BerryLayout>
  );
}
