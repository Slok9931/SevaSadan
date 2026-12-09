import { pino } from 'pino';

const isDevelopment = (process.env.NODE_ENV ?? 'development') === 'development';

export const logger = pino({
  level: process.env.LOG_LEVEL ?? 'info',
  base: { service: 'sevasadan-api' },
  // Personal data and credentials must never reach the logs.
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.token',
      '*.phone',
      '*.email',
      '*.aadhaar',
    ],
    censor: '[redacted]',
  },
  ...(isDevelopment ? { transport: { target: 'pino-pretty', options: { colorize: true } } } : {}),
});
