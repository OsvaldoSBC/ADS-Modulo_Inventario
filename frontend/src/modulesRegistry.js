import { IconTag, IconBox } from '@tabler/icons-react';

/**
 * Registro central de módulos visibles en la barra superior (estilo Eleventa).
 * Muestra únicamente Producto (F3) e Inventario (F4).
 */
export const POS_MODULES = [
  {
    id: 'productos',
    shortcut: 'F3',
    code: 'MP',
    label: 'Producto',
    subtitle: 'Catálogo de artículos, precios y modalidades',
    icon: IconTag,
    status: 'integrable',
    roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA', 'EMPLEADO'],
    component: null,
    remoteUrl: import.meta.env.VITE_MODULE_PRODUCTOS_URL || '',
    contract: {
      repoPath: 'frontend/src/modulesRegistry.js -> productos.component',
      apiInbound: ['GET /api/catalogos', 'GET /api/productos', 'GET /api/productos/:id'],
      apiOutbound: ['Catálogo base, códigos de barras y kits'],
      intTables: ['producto', 'producto_kit_componente', 'codigo_barras_producto'],
      notes: 'Inventario consulta el catálogo de Producto en modo solo lectura para selectores, kits y confidencialidad de costos.',
    },
  },
  {
    id: 'inventario',
    shortcut: 'F4',
    code: 'MI',
    label: 'Inventario',
    subtitle: 'Existencias multialmacén, lotes, traspasos, movimientos y alertas',
    icon: IconBox,
    status: 'activo',
    roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA', 'EMPLEADO'],
    component: 'INTERNAL_INVENTARIO',
    remoteUrl: '',
    contract: null,
  },
];
