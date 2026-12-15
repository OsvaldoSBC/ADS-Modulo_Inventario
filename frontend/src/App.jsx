import React, { useCallback, useEffect, useState } from 'react';
import {
  IconLayoutGrid,
  IconList,
  IconAdjustments,
  IconClock,
  IconArrowsLeftRight,
  IconCash,
  IconFileText,
  IconBell,
  IconPlugConnected,
} from '@tabler/icons-react';
import { api } from './api.js';
import { useAuth } from './context/AuthContext.jsx';
import LoginPage from './components/LoginPage.jsx';
import BerryLayout from './components/BerryLayout.jsx';
import ToastBanner from './components/ToastBanner.jsx';

import { POS_MODULES } from './modulesRegistry.js';
import ProductoModule, { PRODUCTO_TABS_META, buildProductoSidebarGroups } from './ProductoModule.jsx';
import InventarioModule, { INVENTARIO_TABS_META } from './InventarioModule.jsx';
import IntegracionPage from './pages/IntegracionPage.jsx';

export default function App() {
  const { user, loading, can } = useAuth();
  const [activeModule, setActiveModule] = useState('productos');
  const [prodTab, setProdTab] = useState('catalogo');
  const [invTab, setInvTab] = useState('resumen');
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
  const [catalogos, setCatalogos] = useState({
    departamentos: [],
    unidades: [],
    impuestos: [],
    proveedores: [],
    almacenes: [],
    cajas: [],
  });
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
      setActiveModule('productos');
      setProdTab('catalogo');
      setInvTab('resumen');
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
    return <LoginPage subtitle="Punto de Venta · Producto e Inventario" description="Catálogo maestro, tarifas, almacenes y control PEPS" />;
  }

  const currentMod = POS_MODULES.find((m) => m.id === activeModule) || POS_MODULES[0];
  const [prodTitle, prodSub] = PRODUCTO_TABS_META[prodTab] || PRODUCTO_TABS_META.catalogo;
  const [invTitle, invSub] = INVENTARIO_TABS_META[invTab] || INVENTARIO_TABS_META.resumen;

  const pageTitle =
    activeModule === 'productos'
      ? prodTitle
      : activeModule === 'inventario'
      ? invTitle
      : activeModule === 'integracion'
      ? 'Integración'
      : currentMod.label;

  const pageSub =
    activeModule === 'productos'
      ? prodSub
      : activeModule === 'inventario'
      ? invSub
      : activeModule === 'integracion'
      ? 'Tablas puente y verificación referencial entre módulos'
      : currentMod.subtitle;

  const inventarioSidebarGroups = [
    {
      title: 'General',
      items: [{ id: 'resumen', label: 'Resumen', icon: IconLayoutGrid, show: true }],
    },
    {
      title: 'Inventario',
      items: [
        { id: 'stock', label: 'Existencias', icon: IconList, show: true },
        { id: 'ajustes', label: 'Ajustes', icon: IconAdjustments, show: can('ADMINISTRADOR') },
        { id: 'lotes', label: 'Lotes', icon: IconClock, show: true },
        { id: 'traspasos', label: 'Traspasos', icon: IconArrowsLeftRight, show: can('ADMINISTRADOR') },
      ],
    },
    {
      title: 'Reportes',
      items: [
        { id: 'valuado', label: 'Valuado', icon: IconCash, show: can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') },
        { id: 'kardex', label: 'Movimientos', icon: IconFileText, show: can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') },
        { id: 'alertas', label: 'Alertas', icon: IconBell, badge: resumen.alertas_pendientes, show: true },
      ],
    },
    {
      title: 'Sistema',
      items: [{ id: 'integracion', label: 'Integración', icon: IconPlugConnected, show: true, isModule: true }],
    },
  ];

  const sidebarGroups =
    activeModule === 'productos'
      ? buildProductoSidebarGroups(can)
      : activeModule === 'inventario'
      ? inventarioSidebarGroups
      : buildProductoSidebarGroups(can);

  const activeTab = activeModule === 'inventario' ? invTab : prodTab;
  const onSelectTab = activeModule === 'inventario' ? setInvTab : setProdTab;
  const alertasPendientesList = alertas.filter((a) => !a.atendida);

  function renderActiveModule() {
    if (activeModule === 'productos') {
      return (
        <ProductoModule
          activeTab={prodTab}
          onSelectTab={setProdTab}
          searchQuery={searchQuery}
          sharedCatalogos={catalogos}
          sharedProductos={productos}
          onReloadBase={cargarBase}
        />
      );
    }
    if (activeModule === 'inventario') {
      return (
        <InventarioModule
          activeTab={invTab}
          onSelectTab={setInvTab}
          searchQuery={searchQuery}
          sharedState={{ resumen, catalogos, productos, almacenes, lotes, alertas, usuarios }}
          onReloadBase={cargarBase}
        />
      );
    }
    return <IntegracionPage />;
  }

  return (
    <BerryLayout
      modules={POS_MODULES}
      activeModule={activeModule}
      onSelectModule={setActiveModule}
      sidebarGroups={sidebarGroups}
      activeTab={activeTab}
      onSelectTab={onSelectTab}
      pageTitle={pageTitle}
      pageSub={pageSub}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      onSearchSubmitTab={() => {
        if (activeModule === 'inventario') {
          if (invTab !== 'stock') setInvTab('stock');
        } else {
          if (activeModule !== 'productos') setActiveModule('productos');
          if (prodTab !== 'catalogo') setProdTab('catalogo');
        }
      }}
      alertasPendientes={resumen.alertas_pendientes}
      alertasRecientes={alertasPendientesList}
      showAlertsBell
      health={health}
    >
      {globalError && <ToastBanner toast={{ type: 'err', message: globalError }} onClose={() => setGlobalError('')} />}
      {renderActiveModule()}
    </BerryLayout>
  );
}
