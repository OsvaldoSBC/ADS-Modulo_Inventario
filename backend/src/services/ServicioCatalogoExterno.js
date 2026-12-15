const CATALOGO_LOCAL_EXTERNO = new Map([
  ['7501055311453', { descripcion: 'Yogurt Bebible Fresa 220 g', unidad: 'PZA', precio_sugerido: 16.0 }],
  ['7501000112201', { descripcion: 'Aceite Vegetal Comestible 900 ml', unidad: 'PZA', precio_sugerido: 44.5 }],
  ['7501030420019', { descripcion: 'Pan Blanco Grande 680 g', unidad: 'PZA', precio_sugerido: 42.0 }],
  ['7501055300013', { descripcion: 'Agua Natural Embotellada 1 L', unidad: 'PZA', precio_sugerido: 14.0 }],
  ['7501011111011', { descripcion: 'Frijol Pinto En Bolsa 900 g', unidad: 'PZA', precio_sugerido: 38.0 }],
  ['7501020512340', { descripcion: 'Leche Deslactosada 1 L', unidad: 'PZA', precio_sugerido: 27.0 }],
]);

export async function consultarCatalogoExterno(codigoRaw) {
  const codigo = String(codigoRaw || '').trim();
  if (!codigo) return { encontrado: false, codigo: '' };

  if (process.env.EXTERNAL_CATALOG_URL) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const r = await fetch(`${process.env.EXTERNAL_CATALOG_URL}/${encodeURIComponent(codigo)}`, {
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (r.ok) {
        const data = await r.json();
        if (data?.descripcion) {
          return { encontrado: true, codigo, origen: 'remoto', ...data };
        }
      }
    } catch {
      // Continua con catalogo de referencia local
    }
  }

  const hit = CATALOGO_LOCAL_EXTERNO.get(codigo);
  if (hit) {
    return { encontrado: true, codigo, origen: 'referencia', ...hit };
  }

  return {
    encontrado: false,
    codigo,
    origen: 'ninguno',
    descripcion: '',
  };
}
