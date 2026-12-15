import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { AppError } from '../../middleware/errorHandler.js';
import { requireAuth, signToken, verificarPinAdmin } from '../../middleware/auth.js';
import { obtenerUsuarioConAuth } from '../integration/integration.service.js';
import { msj } from '../../utils/mensajes.js';

const router = Router();

router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    throw new AppError(msj('msj2', 'Captura usuario y contraseña'), 400);
  }
  const userRow = await obtenerUsuarioConAuth(String(username).trim());
  if (!userRow || !userRow.activo) {
    throw new AppError('Credenciales inválidas o usuario inactivo.', 401);
  }
  const ok = await bcrypt.compare(String(password), userRow.contrasena_hash);
  if (!ok) {
    throw new AppError('Credenciales inválidas.', 401);
  }

  const user = {
    id_usuario: userRow.id_usuario,
    username: userRow.username,
    nombre_completo: userRow.nombre_completo,
    rol: userRow.rol,
    id_sucursal_principal: userRow.id_sucursal_principal,
  };
  const token = signToken(user);
  res.json({ token, user });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.post('/verificar-pin', requireAuth, async (req, res) => {
  const { pin } = req.body || {};
  const idAdmin = await verificarPinAdmin(pin);
  if (!idAdmin) {
    return res.status(403).json({
      autorizado: false,
      error: msj('msj15', 'PIN o contraseña de Administrador incorrecto'),
    });
  }
  res.json({ autorizado: true, id_usuario_autoriza: idAdmin });
});

export default router;
