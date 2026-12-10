/** An error whose message is safe to show to the caller. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export const errors = {
  badRequest: (message: string, details?: unknown) =>
    new AppError(400, 'BAD_REQUEST', message, details),
  unauthorized: (message = 'Please sign in to continue') =>
    new AppError(401, 'UNAUTHORIZED', message),
  forbidden: (message = 'You do not have permission to do this') =>
    new AppError(403, 'FORBIDDEN', message),
  notFound: (what = 'Resource') => new AppError(404, 'NOT_FOUND', `${what} not found`),
  conflict: (message: string) => new AppError(409, 'CONFLICT', message),
  serviceUnavailable: (message: string) => new AppError(503, 'SERVICE_UNAVAILABLE', message),
  tooManyRequests: (message = 'Too many requests. Please try again shortly') =>
    new AppError(429, 'TOO_MANY_REQUESTS', message),
};
