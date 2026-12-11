import './instrument';
import { createApp } from './app';
import { buildContainer } from './container';
import { startMaintenanceScheduler } from './modules/maintenance/maintenance.service';
import { getEnv } from './config/env';
import { connectDb, disconnectDb } from './lib/db';
import { logger } from './lib/logger';
import { startSelfPing } from './lib/self-ping';

async function main(): Promise<void> {
  const env = getEnv();
  const container = buildContainer(env);
  const app = createApp(container);

  // Listen first so the hosting platform sees the port open while the database connects.
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'API listening');
  });

  await connectDb(env.MONGODB_URI);

  startMaintenanceScheduler(() => container.maintenance.run());
  if (env.NODE_ENV === 'production') {
    startSelfPing(env.RENDER_EXTERNAL_URL ?? env.PUBLIC_API_URL);
  }

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    server.close(() => {
      disconnectDb()
        .catch((error) => logger.error({ err: error }, 'Error while disconnecting'))
        .finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error) => {
  logger.fatal({ err: error }, 'Failed to start');
  process.exit(1);
});
