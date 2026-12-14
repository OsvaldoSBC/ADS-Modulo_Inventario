import { Router } from 'express';
import {
  listarSucursales,
  listarUsuarios,
  listarClientes,
  listarVentas,
  listarOrdenesCompra,
} from './integration.service.js';

const router = Router();

router.get('/sucursales', async (_req, res) => res.json(await listarSucursales()));
router.get('/usuarios', async (_req, res) => res.json(await listarUsuarios()));
router.get('/clientes', async (_req, res) => res.json(await listarClientes()));
router.get('/ventas', async (_req, res) => res.json(await listarVentas()));
router.get('/ordenes-compra', async (_req, res) => res.json(await listarOrdenesCompra()));

export default router;
