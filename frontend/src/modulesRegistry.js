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
    subtitle: 'Existencias multialmacén, lotes, traspasos, movimientos y alertas',
    icon: IconBox,
    status: 'activo',
    roles: ['ADMINISTRADOR', 'EMPLEADO_CONFIANZA', 'EMPLEADO'],
    component: 'INTERNAL_INVENTARIO',
    remoteUrl: '',
    contract: null,
  },
];
