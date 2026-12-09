import type { ErrorRequestHandler, RequestHandler } from 'express';
import * as Sentry from '@sentry/node';
import { ZodError } from 'zod';
import { AppError, errors } from '../lib/errors';
import { logger } from '../lib/logger';

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(errors.notFound('Route'));
};

interface ErrorBody {
  error: { code: string; message: string; details?: unknown; requestId?: string };
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = typeof req.id === 'string' ? req.id : undefined;

  if (err instanceof ZodError) {
    const body: ErrorBody = {
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Some of the details are not valid',
        details: err.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
        requestId,
      },
    };
    res.status(422).json(body);
    return;
  }

  if (err instanceof AppError) {
    const body: ErrorBody = {
      error: { code: err.code, message: err.message, details: err.details, requestId },
    };
    res.status(err.status).json(body);
    return;
  }

  logger.error({ err, requestId }, 'Unhandled error');
  Sentry.captureException(err);
  const body: ErrorBody = {
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side', requestId },
  };
  res.status(500).json(body);
};
