import { OpenAPIRegistry, OpenApiGeneratorV3, extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';
import { BRAND } from '@sevasadan/shared';

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

const healthResponse = z.object({
  ok: z.boolean(),
  uptimeSeconds: z.number(),
  time: z.string().datetime(),
});

const readyResponse = z.object({ ok: z.boolean(), database: z.enum(['up', 'down']) });

const publicConfigResponse = z.object({
  data: z.object({
    brand: z.object({
      name: z.object({ en: z.string(), hi: z.string() }),
      subtitle: z.object({ en: z.string(), hi: z.string() }),
    }),
    contact: z.object({
      whatsappBusinessNumber: z.string(),
      helplineNumber: z.string(),
      supportEmail: z.string(),
    }),
  }),
});

registry.registerPath({
  method: 'get',
  path: '/health',
  tags: ['System'],
  summary: 'Liveness check used by the keep-alive pinger',
  responses: {
    200: { description: 'The API is running', content: { 'application/json': { schema: healthResponse } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/ready',
  tags: ['System'],
  summary: 'Readiness check including the database',
  responses: {
    200: { description: 'Database connected', content: { 'application/json': { schema: readyResponse } } },
    503: { description: 'Database not connected', content: { 'application/json': { schema: readyResponse } } },
  },
});

registry.registerPath({
  method: 'get',
  path: '/api/v1/config/public',
  tags: ['Public'],
  summary: 'Non-secret settings for the website',
  responses: {
    200: { description: 'Public settings', content: { 'application/json': { schema: publicConfigResponse } } },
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
