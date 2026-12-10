import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import {
  authSessionResponseSchema,
  BRAND,
  codeSentResponseSchema,
  googleLoginInputSchema,
  healthResponseSchema,
  pilgrimCodeRequestSchema,
  pilgrimCodeVerifySchema,
  premisesInputSchema,
  premisesListResponseSchema,
  premisesResponseSchema,
  publicConfigResponseSchema,
  roomInputSchema,
  roomListResponseSchema,
  roomResponseSchema,
} from '@sevasadan/shared';

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

const bearerAuth = registry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
});

const json = <T extends z.ZodType>(schema: T) => ({ 'application/json': { schema } });
const body = <T extends z.ZodType>(schema: T) => ({ content: json(schema), required: true });
const ok = <T extends z.ZodType>(description: string, schema: T) => ({
  description,
  content: json(schema),
});
const secured = [{ [bearerAuth.name]: [] }];
const idParam = z.object({ id: z.string().length(24) });
const roomParams = z.object({ id: z.string().length(24), roomId: z.string().length(24) });
const errorResponses = {
  401: { description: 'Not signed in' },
  403: { description: 'Not allowed for this role' },
  422: { description: 'Some of the details are not valid' },
};

const readyResponse = z.object({ ok: z.boolean(), database: z.enum(['up', 'down']) });

registry.registerPath({
  method: 'get',
  path: '/health',
  tags: ['System'],
  summary: 'Liveness check used by the keep-alive pinger',
  responses: {
    200: {
      description: 'The API is running',
      content: { 'application/json': { schema: healthResponseSchema } },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/ready',
  tags: ['System'],
  summary: 'Readiness check including the database',
  responses: {
    200: {
      description: 'Database connected',
      content: { 'application/json': { schema: readyResponse } },
    },
    503: {
      description: 'Database not connected',
      content: { 'application/json': { schema: readyResponse } },
    },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/config/public',
  tags: ['Public'],
  summary: 'Non-secret settings for the website',
  responses: {
    200: {
      description: 'Public settings',
      content: { 'application/json': { schema: publicConfigResponseSchema } },
    },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/google',
  tags: ['Auth'],
  summary: 'Staff sign-in with a Google ID token. Sets the refresh cookie.',
  request: { body: body(googleLoginInputSchema) },
  responses: {
    200: ok('Session', authSessionResponseSchema),
    403: { description: 'Account not listed for staff access' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/pilgrim/code',
  tags: ['Auth'],
  summary: 'Email a 6-digit sign-in code to a pilgrim',
  request: { body: body(pilgrimCodeRequestSchema) },
  responses: {
    200: ok('Code sent', codeSentResponseSchema),
    429: { description: 'Too many requests' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/pilgrim/verify',
  tags: ['Auth'],
  summary: 'Check the emailed code and sign the pilgrim in',
  request: { body: body(pilgrimCodeVerifySchema) },
  responses: {
    200: ok('Session', authSessionResponseSchema),
    400: { description: 'Wrong or expired code' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/refresh',
  tags: ['Auth'],
  summary: 'Swap the refresh cookie for a new session (send header X-Requested-With: sevasadan)',
  responses: {
    200: ok('Session', authSessionResponseSchema),
    401: { description: 'No valid refresh cookie' },
  },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/auth/logout',
  tags: ['Auth'],
  summary: 'End the session (send header X-Requested-With: sevasadan)',
  responses: { 204: { description: 'Signed out' } },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/premises',
  tags: ['Premises'],
  summary: 'Active premises, for pilgrims',
  responses: { 200: ok('Premises', premisesListResponseSchema) },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/admin/premises',
  tags: ['Admin'],
  summary: 'All premises including inactive (permission room:read)',
  security: secured,
  responses: { 200: ok('Premises', premisesListResponseSchema), ...errorResponses },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/admin/premises',
  tags: ['Admin'],
  summary: 'Create a premises (permission premises:manage)',
  security: secured,
  request: { body: body(premisesInputSchema) },
  responses: { 201: ok('Created', premisesResponseSchema), ...errorResponses },
});

registry.registerPath({
  method: 'put',
  path: '/api/v1/admin/premises/{id}',
  tags: ['Admin'],
  summary: 'Update a premises (permission premises:manage)',
  security: secured,
  request: { params: idParam, body: body(premisesInputSchema) },
  responses: {
    200: ok('Updated', premisesResponseSchema),
    404: { description: 'Not found' },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/admin/premises/{id}/rooms',
  tags: ['Admin'],
  summary: 'Rooms of a premises (permission room:read)',
  security: secured,
  request: { params: idParam },
  responses: { 200: ok('Rooms', roomListResponseSchema), ...errorResponses },
});

registry.registerPath({
  method: 'post',
  path: '/api/v1/admin/premises/{id}/rooms',
  tags: ['Admin'],
  summary: 'Add a room (permission room:manage)',
  security: secured,
  request: { params: idParam, body: body(roomInputSchema) },
  responses: {
    201: ok('Created', roomResponseSchema),
    409: { description: 'Room number already used' },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'put',
  path: '/api/v1/admin/premises/{id}/rooms/{roomId}',
  tags: ['Admin'],
  summary: 'Update a room (permission room:manage)',
  security: secured,
  request: { params: roomParams, body: body(roomInputSchema) },
  responses: {
    200: ok('Updated', roomResponseSchema),
    404: { description: 'Not found' },
    ...errorResponses,
  },
});

registry.registerPath({
  method: 'delete',
  path: '/api/v1/admin/premises/{id}/rooms/{roomId}',
  tags: ['Admin'],
  summary: 'Delete a room (permission room:manage)',
  security: secured,
  request: { params: roomParams },
  responses: {
    204: { description: 'Deleted' },
    404: { description: 'Not found' },
    ...errorResponses,
  },
});

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV3(registry.definitions).generateDocument({
    openapi: '3.0.3',
    info: {
      title: `${BRAND.name.en} API`,
      version: '0.1.0',
      description: `Backend for ${BRAND.name.en} (${BRAND.subtitle.en}).`,
    },
    servers: [{ url: '/' }],
  });
}
