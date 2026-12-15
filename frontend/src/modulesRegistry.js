import { IconTag, IconBox } from '@tabler/icons-react';

export const POS_MODULES = [
  {
    id: 'productos',
    shortcut: 'F3',
    code: 'MP',
    label: 'Producto',
    subtitle: 'Catálogo maestro, tarifas, promociones y etiquetas',
    icon: IconTag,
    status: 'activo',
    roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA', 'EMPLEADO'],
    component: 'INTERNAL_PRODUCTO',
    remoteUrl: '',
    contract: null,
  },
  {
    id: 'inventario',
    shortcut: 'F4',
    code: 'MI',
    label: 'Inventario',
    subtitle: 'Existencias multialmacén, lotes, traspasos y Kardex',
    icon: IconBox,
    status: 'integrable',
    roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA', 'EMPLEADO'],
    component: null,
    remoteUrl: import.meta.env.VITE_MODULE_INVENTARIO_URL || '',
    contract: {
      repoPath: 'frontend/src/modulesRegistry.js -> inventario.component',
      apiInbound: ['POST /api/productos (usa_inventario)', 'GET /api/productos'],
      apiOutbound: ['Existencias por almacén y lotes PEPS'],
      intTables: ['inventario_stock', 'almacen', 'lote_inventario'],
      notes: 'El módulo de Producto sincroniza existencias y umbrales iniciales hacia Inventario en cada alta o importación.',
    },
  },
];
