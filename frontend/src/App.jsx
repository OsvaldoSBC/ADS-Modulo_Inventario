import React, { useEffect, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './context/AuthContext.jsx';
import LoginPage from './components/LoginPage.jsx';
import BerryLayout from './components/BerryLayout.jsx';
import ToastBanner from './components/ToastBanner.jsx';

import DashboardPage from './pages/DashboardPage.jsx';
import InventarioStockPage from './pages/InventarioStockPage.jsx';
import InventarioAjustesPage from './pages/InventarioAjustesPage.jsx';
import InventarioLotesPage from './pages/InventarioLotesPage.jsx';
import InventarioTraspasosPage from './pages/InventarioTraspasosPage.jsx';
import InventarioValuadoPage from './pages/InventarioValuadoPage.jsx';
import InventarioKardexPage from './pages/InventarioKardexPage.jsx';
import InventarioAlertasPage from './pages/InventarioAlertasPage.jsx';
import IntegracionPage from './pages/IntegracionPage.jsx';

const META = {
  resumen: ['Resumen de Inventario', 'Panel operativo multialmacén con valuación vigente F7 y alertas'],
  stock: ['Existencias y Entradas', 'Consulta por almacén, entradas (MI-CU1), bajos (MI-CU3) y descuento PEPS (MI-CU8)'],
  ajustes: ['Ajustes y Conteo Físico', 'Correcciones manuales, mermas y conteo físico auditado (MI-CU2)'],
  lotes: ['Lotes y Caducidades', 'Control PEPS por fecha de vencimiento (MI-RN3, MI-RN5, MI-RN7)'],
  traspasos: ['Traspasos entre Almacenes', 'Traslados atómicos con Kardex dual (MI-CU7)'],
  valuado: ['Reporte Valuado de Inventario', 'Valor monetario vigente excluyendo lotes caducados (MI-CU4)'],
  kardex: ['Movimientos y Kardex', 'Bitácora inmutable por producto (MI-CU6) y reporte operativo (MI-CU5)'],
  alertas: ['Monitor de Alertas', 'Stock mínimo y lotes próximos a caducar o vencidos (MI-CU9)'],
  integracion: ['Capa de Integración (int_*)', 'Datos externos desacoplados y verificación referencial sin FKs'],
};

export default function App() {
  const { user, loading, can } = useAuth();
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

  async function cargarBase() {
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
  }

  useEffect(() => {
    if (user) {
      setTab('resumen');
      cargarBase();
    }
  }, [user]);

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

  const [title, sub] = META[tab] || META.resumen;
  const alertasPendientesList = alertas.filter((a) => !a.atendida);

  return (
    <BerryLayout
      activeTab={tab}
      onSelectTab={setTab}
      pageTitle={title}
      pageSub={sub}
      searchQuery={searchQuery}
      onSearchChange={setSearchQuery}
      alertasPendientes={resumen.alertas_pendientes}
      alertasRecientes={alertasPendientesList}
      health={health}
    >
      {globalError && <ToastBanner toast={{ type: 'err', message: globalError }} onClose={() => setGlobalError('')} />}

      {tab === 'resumen' && (
        <DashboardPage resumen={resumen} alertas={alertasPendientesList} onNavigate={setTab} />
      )}
      {tab === 'stock' && (
        <InventarioStockPage
          productos={productos}
          almacenes={almacenes}
          catalogos={catalogos}
          searchQuery={searchQuery}
          onChanged={cargarBase}
        />
      )}
      {tab === 'ajustes' && can('ADMINISTRADOR') && (
        <InventarioAjustesPage
          productos={productos}
          almacenes={almacenes}
          lotes={lotes}
          onChanged={cargarBase}
        />
      )}
      {tab === 'lotes' && (
        <InventarioLotesPage
          lotes={lotes}
          productos={productos}
          almacenes={almacenes}
          onChanged={cargarBase}
        />
      )}
      {tab === 'traspasos' && can('ADMINISTRADOR') && (
        <InventarioTraspasosPage
          productos={productos}
          almacenes={almacenes}
          onChanged={cargarBase}
        />
      )}
      {tab === 'valuado' && can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') && (
        <InventarioValuadoPage almacenes={almacenes} catalogos={catalogos} />
      )}
      {tab === 'kardex' && can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') && (
        <InventarioKardexPage
          productos={productos}
          almacenes={almacenes}
          catalogos={catalogos}
          usuarios={usuarios}
        />
      )}
      {tab === 'alertas' && (
        <InventarioAlertasPage almacenes={almacenes} onChanged={cargarBase} />
      )}
      {tab === 'integracion' && <IntegracionPage />}
    </BerryLayout>
  );
}
