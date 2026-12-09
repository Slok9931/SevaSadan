import { randomUUID } from 'node:crypto';
import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import * as Sentry from '@sentry/node';
import swaggerUi from 'swagger-ui-express';
import { getEnv } from './config/env';
import { logger } from './lib/logger';
import { buildOpenApiDocument } from './docs/registry';
import { docsAuth } from './middleware/docs-auth';
import { errorHandler, notFoundHandler } from './middleware/error-handler';
import { globalRateLimiter } from './middleware/rate-limit';
import { healthRouter } from './modules/health/health.routes';
import { publicConfigRouter } from './modules/public-config/public-config.routes';

export function createApp(): Express {
  const env = getEnv();
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  // Health checks come first: no logging noise, no rate limit, no auth.
  app.use(healthRouter);
  app.use('/api/v1', healthRouter);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers['x-request-id'];
        const id = typeof incoming === 'string' && incoming.length <= 100 ? incoming : randomUUID();
        res.setHeader('x-request-id', id);
        return id;
      },
    }),
  );

  if (env.ENABLE_DOCS) {
    // Swagger UI needs inline scripts, so it gets its own relaxed security headers.
    app.use(
      '/docs',
      helmet({ contentSecurityPolicy: false }),
      docsAuth(env),
      swaggerUi.serve,
      swaggerUi.setup(buildOpenApiDocument()),
    );
  }

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(globalRateLimiter);

  app.use('/api/v1', publicConfigRouter);

  app.use(notFoundHandler);
  Sentry.setupExpressErrorHandler(app);
  app.use(errorHandler);

  return app;
}
