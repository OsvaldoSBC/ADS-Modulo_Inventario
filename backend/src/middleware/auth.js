import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';
import { AppError } from './errorHandler.js';

const SECRET = process.env.JWT_SECRET || 'abarrotec-dev-secret-2026';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

function toBase64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function fromBase64Url(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/') + pad, 'base64').toString('utf8');
}

export function signToken(user) {
  const payload = {
    id_usuario: user.id_usuario,
    username: user.username,
    nombre_completo: user.nombre_completo,
    rol: user.rol,
    id_sucursal_principal: user.id_sucursal_principal,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = toBase64Url(crypto.createHmac('sha256', SECRET).update(encoded).digest());
  return `${encoded}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) {
    return null;
  }
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = toBase64Url(crypto.createHmac('sha256', SECRET).update(encoded).digest());
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const payload = JSON.parse(fromBase64Url(encoded));
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const payload = verifyToken(token);
  if (!payload) {
    return next(new AppError('Sesión inválida o expirada. Inicia sesión nuevamente.', 401));
  }
  req.user = {
    id_usuario: payload.id_usuario,
    username: payload.username,
    nombre_completo: payload.nombre_completo,
    rol: payload.rol,
    id_sucursal_principal: payload.id_sucursal_principal,
  };
  next();
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Sesión requerida.', 401));
    }
    if (!roles.includes(req.user.rol)) {
      return next(
        new AppError(
          'msj17: Permisos insuficientes: esta operación requiere autorización de Administrador o Empleado de confianza.',
          403
        )
      );
    }
    next();
  };
}

export async function verificarPinAdmin(pin, conn = pool) {
  if (!pin || !String(pin).trim()) return null;
  const candidate = String(pin).trim();
  const [admins] = await conn.query(
    `SELECT u.id_usuario, a.contrasena_hash, a.pin_autorizacion_hash
     FROM int_usuario u
     JOIN int_usuario_auth a ON a.id_usuario = u.id_usuario
     WHERE u.rol = 'ADMINISTRADOR' AND u.activo = 1`
  );
  for (const adm of admins) {
    if (adm.pin_autorizacion_hash && (await bcrypt.compare(candidate, adm.pin_autorizacion_hash))) {
      return adm.id_usuario;
    }
    if (adm.contrasena_hash && (await bcrypt.compare(candidate, adm.contrasena_hash))) {
      return adm.id_usuario;
    }
  }
  return null;
}
