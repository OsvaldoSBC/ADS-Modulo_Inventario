import React, { useCallback, useEffect, useState } from 'react';
import {
  IconList,
  IconPlus,
  IconFolder,
  IconSparkles,
  IconCurrencyDollar,
  IconUpload,
  IconChartBar,
  IconBarcode,
  IconFileText,
  IconPlugConnected,
} from '@tabler/icons-react';
import { api } from './api.js';
import { useAuth } from './context/AuthContext.jsx';
import ToastBanner from './components/ToastBanner.jsx';

import ProductoCatalogoPage from './pages/producto/ProductoCatalogoPage.jsx';
import ProductoFormPage from './pages/producto/ProductoFormPage.jsx';
import ProductoDepartamentosPage from './pages/producto/ProductoDepartamentosPage.jsx';
import ProductoPromocionesPage from './pages/producto/ProductoPromocionesPage.jsx';
import ProductoMasivoPage from './pages/producto/ProductoMasivoPage.jsx';
import ProductoImportarPage from './pages/producto/ProductoImportarPage.jsx';
import ProductoVentasPage from './pages/producto/ProductoVentasPage.jsx';
import ProductoEtiquetasPage from './pages/producto/ProductoEtiquetasPage.jsx';
import ProductoListaPreciosPage from './pages/producto/ProductoListaPreciosPage.jsx';

export const PRODUCTO_TABS_META = {
  catalogo: ['Catálogo de productos', 'Consulta general, existencia de kits y confidencialidad por rol'],
  gestionar: ['Alta y edición', 'Registro integral de productos, redondeo comercial y bitácora de cambios'],
  departamentos: ['Departamentos', 'Administración de categorías con protección de - Sin Departamento -'],
  promociones: ['Promociones', 'Vigencias, rangos de cantidad y validación de margen'],
  masivo: ['Actualizar precios', 'Ajuste masivo por departamento o proveedor con vista previa'],
  importar: ['Importar Excel', 'Carga masiva en dos pasos con validación previa'],
  ventas: ['Historial de ventas', 'Unidades e importes vendidos en ventas completadas'],
  etiquetas: ['Etiquetas 290', 'Generación PDF para impresora térmica 58/80 mm y cenefa'],
  lista_precios: ['Lista de precios', 'Lista comercial pública excluyendo costos y márgenes'],
};

export function buildProductoSidebarGroups(can) {
  return [
    {
      title: 'Catálogo',
      items: [
        { id: 'catalogo', label: 'Catálogo', icon: IconList, show: true },
        { id: 'gestionar', label: 'Alta y edición', icon: IconPlus, show: can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') },
        { id: 'departamentos', label: 'Departamentos', icon: IconFolder, show: can('ADMINISTRADOR') },
      ],
    },
    {
      title: 'Precios y Carga',
      items: [
        { id: 'promociones', label: 'Promociones', icon: IconSparkles, show: can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') },
        { id: 'masivo', label: 'Actualizar precios', icon: IconCurrencyDollar, show: can('ADMINISTRADOR') },
        { id: 'importar', label: 'Importar Excel', icon: IconUpload, show: can('ADMINISTRADOR') },
      ],
    },
    {
      title: 'Reportes y Etiquetas',
      items: [
        { id: 'ventas', label: 'Historial ventas', icon: IconChartBar, show: can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') },
        { id: 'etiquetas', label: 'Etiquetas 290', icon: IconBarcode, show: can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') },
        { id: 'lista_precios', label: 'Lista de precios', icon: IconFileText, show: can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') },
      ],
    },
    {
      title: 'Sistema',
      items: [{ id: 'integracion', label: 'Integración', icon: IconPlugConnected, show: true, isModule: true }],
    },
  ];
}

export default function ProductoModule({
  activeTab: controlledTab,
  onSelectTab: onControlledSelectTab,
  searchQuery = '',
  sharedCatalogos = null,
  sharedProductos = null,
  onReloadBase = null,
}) {
  const { user, can } = useAuth();
  const [internalTab, setInternalTab] = useState('catalogo');
  const tab = controlledTab ?? internalTab;
  const setTab = onControlledSelectTab ?? setInternalTab;

  const [editingId, setEditingId] = useState(null);
  const [localError, setLocalError] = useState('');
  const [localCatalogos, setLocalCatalogos] = useState({
    departamentos: [],
    unidades: [],
    impuestos: [],
    proveedores: [],
    almacenes: [],
    cajas: [],
  });
  const [localProductos, setLocalProductos] = useState([]);

  const cargarLocal = useCallback(async () => {
    if (!user || (sharedCatalogos && sharedProductos)) return;
    try {
      setLocalError('');
      const [cat, prods] = await Promise.all([api.catalogos(), api.productos()]);
      setLocalCatalogos(cat);
      setLocalProductos(prods);
    } catch (err) {
      setLocalError(err.message);
    }
  }, [user, sharedCatalogos, sharedProductos]);

  useEffect(() => {
    if (!sharedCatalogos && user) {
      cargarLocal();
    }
  }, [sharedCatalogos, user, cargarLocal]);

  const catalogos = sharedCatalogos ?? localCatalogos;
  const productos = sharedProductos ?? localProductos;
  const handleChanged = onReloadBase ?? cargarLocal;

  function openEdit(idProd) {
    setEditingId(idProd);
    setTab('gestionar');
  }

  return (
    <>
      {localError && <ToastBanner toast={{ type: 'err', message: localError }} onClose={() => setLocalError('')} />}

      {tab === 'catalogo' && (
        <ProductoCatalogoPage
          catalogos={catalogos}
          searchQuery={searchQuery}
          onEditProducto={openEdit}
          onNavigate={setTab}
        />
      )}

      {tab === 'gestionar' && can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') && (
        <ProductoFormPage
          catalogos={catalogos}
          productos={productos}
          editingId={editingId}
          onSelectEdit={setEditingId}
          onChanged={handleChanged}
        />
      )}

      {tab === 'departamentos' && can('ADMINISTRADOR') && (
        <ProductoDepartamentosPage onChanged={handleChanged} />
      )}

      {tab === 'promociones' && can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') && (
        <ProductoPromocionesPage productos={productos} />
      )}

      {tab === 'masivo' && can('ADMINISTRADOR') && (
        <ProductoMasivoPage catalogos={catalogos} onChanged={handleChanged} />
      )}

      {tab === 'importar' && can('ADMINISTRADOR') && (
        <ProductoImportarPage onChanged={handleChanged} />
      )}

      {tab === 'ventas' && can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') && (
        <ProductoVentasPage catalogos={catalogos} />
      )}

      {tab === 'etiquetas' && can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') && (
        <ProductoEtiquetasPage productos={productos} />
      )}

      {tab === 'lista_precios' && can('ADMINISTRADOR', 'EMPLEADO_CONFIANZA') && (
        <ProductoListaPreciosPage catalogos={catalogos} />
      )}
    </>
  );
}
