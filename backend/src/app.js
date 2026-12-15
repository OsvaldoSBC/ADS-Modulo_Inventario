import express from 'express';
import cors from 'cors';
import { pool } from './config/db.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import authRoutes from './modules/auth/auth.routes.js';
import integrationRoutes from './modules/integration/integration.routes.js';
import productoRoutes from './modules/producto/producto.routes.js';
import inventarioRoutes from './modules/inventario/inventario.routes.js';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || true,
      exposedHeaders: ['Content-Disposition', 'X-Mensaje'],
    })
  );
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', async (_req, res) => {
    const [rows] = await pool.query('SELECT DATABASE() AS db, VERSION() AS mysql_version');
    res.json({ status: 'ok', ...rows[0] });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/integracion', integrationRoutes);
  app.use('/api', productoRoutes);
  app.use('/api/inventario', inventarioRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
