import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import {
  listarSucursales,
  listarUsuarios,
  listarClientes,
  listarVentas,
  listarFormasPago,
  listarTurnos,
  verificarIntegridad,
} from './integration.service.js';

const router = Router();

router.use(requireAuth);

router.get('/sucursales', async (_req, res) => res.json(await listarSucursales()));
router.get('/usuarios', async (_req, res) => res.json(await listarUsuarios()));
router.get('/clientes', async (_req, res) => res.json(await listarClientes()));
router.get('/ventas', async (_req, res) => res.json(await listarVentas()));
router.get('/formas-pago', async (_req, res) => res.json(await listarFormasPago()));
router.get('/turnos', async (_req, res) => res.json(await listarTurnos()));
router.get('/integridad', async (_req, res) => res.json(await verificarIntegridad()));

export default router;
