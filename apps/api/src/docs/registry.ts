import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { BRAND, healthResponseSchema, publicConfigResponseSchema } from '@sevasadan/shared';

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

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
