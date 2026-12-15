import { Router } from 'express';
import multer from 'multer';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import {
  obtenerCatalogos,
  listarProductos,
  buscarSimilares,
  generarCodigoInterno290,
  lookupCatalogoExterno,
  obtenerProductoDetalle,
  crearProducto,
  actualizarProducto,
  darBajaProducto,
  listarHistorialTarifas,
  listarDepartamentos,
  crearDepartamento,
  eliminarDepartamento,
  listarPromociones,
  crearPromocion,
  eliminarPromocion,
  descargarPlantillaExcel,
  prevalidarImportacion,
  confirmarImportacion,
  exportarCatalogo,
  obtenerHistorialVentas,
  exportarHistorialVentas,
  generarEtiquetasPdf,
  previewActualizacionMasiva,
  aplicarActualizacionMasiva,
  obtenerListaPrecios,
  exportarListaPrecios,
  obtenerCorteAnual,
} from './producto.controller.js';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(requireAuth);

router.get('/catalogos', obtenerCatalogos);

// Catalogo y utilidades de Producto (orden especifico antes de :id)
router.get('/productos/similares', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), buscarSimilares);
router.get('/productos/generar-codigo-290', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), generarCodigoInterno290);
router.get('/productos/catalogo-externo/:codigo', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), lookupCatalogoExterno);
router.get('/productos/exportar', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), exportarCatalogo);
router.get('/productos/historial-tarifas', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), listarHistorialTarifas);
router.get('/productos/historial-ventas', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), obtenerHistorialVentas);
router.get('/productos/historial-ventas/exportar', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), exportarHistorialVentas);
router.get('/productos/lista-precios', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), obtenerListaPrecios);
router.get('/productos/lista-precios/exportar', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), exportarListaPrecios);
router.post('/productos/etiquetas/generar', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), generarEtiquetasPdf);

router.post('/productos/actualizacion-masiva/preview', requireRole('ADMINISTRADOR'), previewActualizacionMasiva);
router.post('/productos/actualizacion-masiva/aplicar', requireRole('ADMINISTRADOR'), aplicarActualizacionMasiva);

router.get('/productos/importar/plantilla', requireRole('ADMINISTRADOR'), descargarPlantillaExcel);
router.post('/productos/importar/prevalidar', requireRole('ADMINISTRADOR'), upload.single('archivo'), prevalidarImportacion);
router.post('/productos/importar/confirmar', requireRole('ADMINISTRADOR'), confirmarImportacion);

router.get('/productos', listarProductos);
router.get('/productos/:id', obtenerProductoDetalle);
router.post('/productos', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), crearProducto);
router.put('/productos/:id', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), actualizarProducto);
router.delete('/productos/:id', requireRole('ADMINISTRADOR'), darBajaProducto);

// Departamentos (MP-CU11)
router.get('/departamentos', requireRole('ADMINISTRADOR'), listarDepartamentos);
router.post('/departamentos', requireRole('ADMINISTRADOR'), crearDepartamento);
router.delete('/departamentos/:id', requireRole('ADMINISTRADOR'), eliminarDepartamento);

// Promociones (MP-CU12)
router.get('/promociones', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), listarPromociones);
router.post('/promociones', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), crearPromocion);
router.delete('/promociones/:id', requireRole('ADMINISTRADOR', 'EMPLEADO_CONFIANZA'), eliminarPromocion);

// Corte anual cifrado (RNF7)
router.get('/auditoria/corte-anual', requireRole('ADMINISTRADOR'), obtenerCorteAnual);

export default router;
