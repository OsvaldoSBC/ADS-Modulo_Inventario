import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './context/AuthContext.jsx';
import ToastBanner from './components/ToastBanner.jsx';

import DashboardPage from './pages/DashboardPage.jsx';
import InventarioStockPage from './pages/InventarioStockPage.jsx';
import InventarioAjustesPage from './pages/InventarioAjustesPage.jsx';
import InventarioLotesPage from './pages/InventarioLotesPage.jsx';
import InventarioTraspasosPage from './pages/InventarioTraspasosPage.jsx';
import InventarioValuadoPage from './pages/InventarioValuadoPage.jsx';
import InventarioKardexPage from './pages/InventarioKardexPage.jsx';
import InventarioAlertasPage from './pages/InventarioAlertasPage.jsx';

export const INVENTARIO_TABS_META = {
  resumen: ['Resumen', 'Panorama general de existencias, valor y avisos'],
  stock: ['Existencias', 'Consulta por almacén, entradas, stock bajo y salidas'],
  ajustes: ['Ajustes', 'Correcciones manuales, mermas y conteo físico'],
  lotes: ['Lotes', 'Control por fecha de caducidad (PEPS)'],
  traspasos: ['Traspasos', 'Traslados de mercancía entre almacenes'],
  valuado: ['Valuado', 'Valor monetario de existencias vigentes'],
  kardex: ['Movimientos', 'Historial inmutable y reporte por periodo'],
  alertas: ['Alertas', 'Avisos de stock mínimo y caducidades'],
};

const EMBEDDED_TABS = [
  { id: 'resumen', label: 'Resumen', roles: null },
  { id: 'stock', label: 'Existencias', roles: null },
  { id: 'ajustes', label: 'Ajustes', roles: ['ADMINISTRADOR'] },
  { id: 'lotes', label: 'Lotes', roles: null },
  { id: 'traspasos', label: 'Traspasos', roles: ['ADMINISTRADOR'] },
  { id: 'valuado', label: 'Valuado', roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA'] },
  { id: 'kardex', label: 'Movimientos', roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA'] },
  { id: 'alertas', label: 'Alertas', roles: null },
];

/**
 * Componente autónomo e integrable del Módulo de Inventario.
 * - Modo integrado en BerryLayout: recibe activeTab/onSelectTab y datos compartidos.
 * - Modo embebido (<InventarioModule embedded />): incluye su propia barra de sub-secciones
 *   para incrustarse dentro de otra interfaz gráfica sin duplicar header ni sidebar.
 */
export default function InventarioModule({
  embedded = false,
  initialTab = 'resumen',
  activeTab: controlledTab,
  onSelectTab: onControlledSelectTab,
  searchQuery = '',
  sharedState = null,
  onReloadBase = null,
}) {
  const { user, can } = useAuth();
  const [internalTab, setInternalTab] = useState(initialTab);
  const tab = controlledTab ?? internalTab;
  const setTab = onControlledSelectTab ?? setInternalTab;

  const [localError, setLocalError] = useState('');
  const [localResumen, setLocalResumen] = useState({
    total_productos: 0,
    valor_inventario: 0,
    bajo_minimo: 0,
    alertas_pendientes: 0,
    lotes_por_vencer: 0,
    por_almacen: [],
    por_departamento: [],
  });
  const [localCatalogos, setLocalCatalogos] = useState({ departamentos: [], unidades: [], proveedores: [] });
  const [localProductos, setLocalProductos] = useState([]);
  const [localAlmacenes, setLocalAlmacenes] = useState([]);
  const [localLotes, setLocalLotes] = useState([]);
  const [localAlertas, setLocalAlertas] = useState([]);
  const [localUsuarios, setLocalUsuarios] = useState([]);

  const cargarLocal = useCallback(async () => {
    if (!user || sharedState) return;
    try {
      setLocalError('');
      const [res, cat, prods, alms, lots, alrs, usrs] = await Promise.all([
        api.inventario.resumen(),
        api.catalogos(),
        api.productos(),
        api.inventario.almacenes(),
        api.inventario.lotes(),
        api.inventario.alertas(),
        api.integracion.usuarios(),
      ]);
      setLocalResumen(res);
      setLocalCatalogos(cat);
      setLocalProductos(prods);
      setLocalAlmacenes(alms);
      setLocalLotes(lots);
      setLocalAlertas(alrs);
      setLocalUsuarios(usrs);
    } catch (err) {
      setLocalError(err.message);
    }
  }, [user, sharedState]);

  useEffect(() => {
    if (!sharedState && user) {
      cargarLocal();
    }
  }, [sharedState, user, cargarLocal]);

  const resumen = sharedState?.resumen ?? localResumen;
  const catalogos = sharedState?.catalogos ?? localCatalogos;
  const productos = sharedState?.productos ?? localProductos;
  const almacenes = sharedState?.almacenes ?? localAlmacenes;
  const lotes = sharedState?.lotes ?? localLotes;
  const alertas = sharedState?.alertas ?? localAlertas;
  const usuarios = sharedState?.usuarios ?? localUsuarios;
  const handleChanged = onReloadBase ?? cargarLocal;

  const alertasPendientesList = alertas.filter((a) => !a.atendida);

  return (
    <>
      {embedded && (
        <div className="subtabs" style={{ marginBottom: 16 }}>
          {EMBEDDED_TABS.filter((t) => !t.roles || can(...t.roles)).map((t) => (
            <button
              key={t.id}
              type="button"
              className={`subtab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {t.id === 'alertas' && alertasPendientesList.length > 0 ? ` (${alertasPendientesList.length})` : ''}
            </button>
          ))}
        </div>
      )}

      {localError && <ToastBanner toast={{ type: 'err', message: localError }} onClose={() => setLocalError('')} />}

      {tab === 'resumen' && (
        <DashboardPage resumen={resumen} alertas={alertasPendientesList} onNavigate={setTab} />
      )}
      {tab === 'stock' && (
        <InventarioStockPage
          productos={productos}
          almacenes={almacenes}
          catalogos={catalogos}
          searchQuery={searchQuery}
          onChanged={handleChanged}
        />
      )}
      {tab === 'ajustes' && can('ADMINISTRADOR') && (
        <InventarioAjustesPage
          productos={productos}
          almacenes={almacenes}
          lotes={lotes}
          onChanged={handleChanged}
        />
      )}
      {tab === 'lotes' && (
        <InventarioLotesPage
          lotes={lotes}
          productos={productos}
          almacenes={almacenes}
          onChanged={handleChanged}
        />
      )}
      {tab === 'traspasos' && can('ADMINISTRADOR') && (
        <InventarioTraspasosPage
          productos={productos}
          almacenes={almacenes}
          onChanged={handleChanged}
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
        <InventarioAlertasPage almacenes={almacenes} onChanged={handleChanged} />
      )}
    </>
  );
}
