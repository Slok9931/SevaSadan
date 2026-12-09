import { Router } from 'express';
import mongoose from 'mongoose';

export const healthRouter = Router();

/** Fast and dependency-free. Hit by the five-minute keep-alive pinger. */
healthRouter.get('/health', (_req, res) => {
  res.status(200).json({
    ok: true,
    uptimeSeconds: Math.round(process.uptime()),
    time: new Date().toISOString(),
  });
});

/** Confirms the database connection. For dashboards and manual checks. */
healthRouter.get('/ready', (_req, res) => {
  const databaseUp = mongoose.connection.readyState === 1;
  res.status(databaseUp ? 200 : 503).json({ ok: databaseUp, database: databaseUp ? 'up' : 'down' });
});
