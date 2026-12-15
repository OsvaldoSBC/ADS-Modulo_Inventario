import crypto from 'node:crypto';
import { pool } from '../config/db.js';

function getKey() {
  const secret = process.env.AUDIT_SECRET || process.env.JWT_SECRET || 'abarrotec-audit-secret-2026';
  return crypto.createHash('sha256').update(secret).digest();
}

export async function generarCorteAnualCifrado(anio = new Date().getFullYear(), incluirInventario = true) {
  const yearNum = Number(anio);
  const [[tarifas], [promociones]] = await Promise.all([
    pool.query(
      `SELECT id_historial_precio, id_producto, id_usuario, id_usuario_autoriza,
              origen_cambio, costo_anterior, costo_nuevo, precio_anterior, precio_nuevo, motivo, fecha_cambio
       FROM historial_precio_costo
       WHERE YEAR(fecha_cambio) = ?
       ORDER BY id_historial_precio ASC`,
      [yearNum]
    ),
    pool.query(
      `SELECT id_promocion, id_producto, id_usuario_crea, nombre_promocion,
              cantidad_desde, cantidad_hasta, precio_promocional, fecha_inicio, fecha_fin, activa
       FROM promocion_producto
       WHERE YEAR(fecha_inicio) = ? OR YEAR(fecha_fin) = ?`,
      [yearNum, yearNum]
    ),
  ]);

  let movimientos = [];
  if (incluirInventario) {
    try {
      const [movs] = await pool.query(
        `SELECT id_movimiento, id_producto, id_almacen, id_lote, id_usuario, tipo_movimiento,
                naturaleza, cantidad, stock_anterior, stock_nuevo, costo_unitario, importe_total, motivo, fecha_movimiento
         FROM movimiento_inventario
         WHERE YEAR(fecha_movimiento) = ?
         ORDER BY id_movimiento ASC`,
        [yearNum]
      );
      movimientos = movs;
    } catch {
      movimientos = [];
    }
  }

  const payload = {
    anio: yearNum,
    generado_en: new Date().toISOString(),
    retencion_anios: 5,
    resumen: {
      registros_tarifas: tarifas.length,
      promociones: promociones.length,
      movimientos_inventario: movimientos.length,
    },
    datos: {
      historial_precio_costo: tarifas,
      promocion_producto: promociones,
      movimiento_inventario: movimientos,
    },
  };

  const json = JSON.stringify(payload);
  const sha256 = crypto.createHash('sha256').update(json).digest('hex');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const encrypted = Buffer.concat([cipher.update(json, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    algoritmo: 'AES-256-GCM',
    anio: yearNum,
    retencion_anios: 5,
    resumen: payload.resumen,
    sha256,
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
}
