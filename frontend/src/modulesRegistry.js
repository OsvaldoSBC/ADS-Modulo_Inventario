import {
  IconShoppingCart,
  IconBarcode,
  IconPackages,
  IconCreditCard,
  IconPlugConnected,
} from '@tabler/icons-react';

/**
 * Registro central de módulos visibles en la barra superior (estilo Eleventa).
 *
 * Cómo integrar otro módulo en esta interfaz:
 * 1) Opción React directa: importa tu componente y asígnalo en `component`.
 * 2) Opción micro-app / otro puerto: define `VITE_MODULE_<ID>_URL` en frontend/.env
 *    o enlázalo en tiempo de ejecución desde la vista del módulo.
 * 3) Opción inversa (usar Inventario dentro de otra interfaz): importa
 *    `<InventarioModule embedded />` desde `src/InventarioModule.jsx`.
 */
export const POS_MODULES = [
  {
    id: 'ventas',
    shortcut: 'F1',
    code: 'MV',
    label: 'Ventas',
    subtitle: 'Punto de venta, cobro en caja y descuento automático PEPS',
    icon: IconShoppingCart,
    status: 'integrable',
    roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA', 'EMPLEADO'],
    component: null,
    remoteUrl: import.meta.env.VITE_MODULE_VENTAS_URL || '',
    contract: {
      repoPath: 'frontend/src/modulesRegistry.js -> ventas.component',
      apiInbound: ['POST /api/inventario/descuento-venta (MI-CU8 / MI-CU33)'],
      apiOutbound: ['GET /api/productos?q=... (F1/F2)'],
      intTables: ['int_venta', 'int_detalle_venta', 'int_caja_turno', 'int_forma_pago'],
      notes: 'Al confirmar el cobro, Ventas invoca el descuento transaccional PEPS de Inventario y registra el folio en int_venta.',
    },
  },
  {
    id: 'productos',
    shortcut: 'F2',
    code: 'MP',
    label: 'Productos',
    subtitle: 'Catálogo maestro, tarifas, códigos de barras, promociones y kits',
    icon: IconBarcode,
    status: 'integrable',
    roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA', 'EMPLEADO'],
    component: null,
    remoteUrl: import.meta.env.VITE_MODULE_PRODUCTOS_URL || '',
    contract: {
      repoPath: 'frontend/src/modulesRegistry.js -> productos.component',
      apiInbound: ['GET /api/catalogos', 'GET /api/productos', 'GET /api/productos/:id'],
      apiOutbound: ['Sincronización de producto, usa_inventario, maneja_lotes_caducidad y kits'],
      intTables: ['producto (solo lectura en Inventario)', 'producto_kit_componente', 'codigo_barras_producto'],
      notes: 'Inventario consulta las tablas de Producto en modo solo lectura para selectores, stock armable (F2) y protección de costos (MP-RN25).',
    },
  },
  {
    id: 'inventario',
    shortcut: 'F3',
    code: 'MI',
    label: 'Inventario',
    subtitle: 'Control multialmacén, lotes PEPS, traspasos, Kardex y alertas',
    icon: IconPackages,
    status: 'activo',
    roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA', 'EMPLEADO'],
    component: 'INTERNAL_INVENTARIO',
    remoteUrl: '',
    contract: null,
  },
  {
    id: 'credito',
    shortcut: 'F4',
    code: 'MC',
    label: 'Crédito',
    subtitle: 'Líneas de crédito, abonos FIFO, liquidaciones y control de mora',
    icon: IconCreditCard,
    status: 'integrable',
    roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA', 'EMPLEADO'],
    component: null,
    remoteUrl: import.meta.env.VITE_MODULE_CREDITO_URL || '',
    contract: {
      repoPath: 'frontend/src/modulesRegistry.js -> credito.component',
      apiInbound: ['GET /api/integracion/clientes', 'GET /api/integracion/ventas'],
      apiOutbound: ['Esquema listo en db/credito/01_credito.sql (F4 / F5)'],
      intTables: ['int_cliente', 'int_venta', 'int_caja_turno', 'int_forma_pago', 'int_usuario'],
      notes: 'Las tablas de Crédito ya existen en MySQL con sus triggers de inmutabilidad; su interfaz se acopla aquí sin alterar Inventario.',
    },
  },
  {
    id: 'integracion',
    shortcut: 'F6',
    code: 'INT',
    label: 'Integración',
    subtitle: 'Contrato int_*, integridad referencial y acoplamiento entre equipos',
    icon: IconPlugConnected,
    status: 'activo',
    roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA', 'EMPLEADO'],
    component: 'INTERNAL_INTEGRACION',
    remoteUrl: '',
    contract: null,
  },
];
