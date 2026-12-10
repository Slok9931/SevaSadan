import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { healthResponseSchema, publicConfigResponseSchema } from '@sevasadan/shared';
import { buildTestApp } from './helpers';

const { app } = buildTestApp();

describe('health', () => {
  it.each(['/health', '/api/v1/health'])(
    'GET %s responds ok without touching the database',
    async (path) => {
      const response = await request(app).get(path);
      expect(response.status).toBe(200);
      expect(healthResponseSchema.parse(response.body).ok).toBe(true);
    },
  );

  it('reports the database as down when it is not connected', async () => {
    const response = await request(app).get('/ready');
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ ok: false, database: 'down' });
  });
});

describe('public config', () => {
  it('returns the brand in English and Hindi', async () => {
    const response = await request(app).get('/api/v1/config/public');
    expect(response.status).toBe(200);
    expect(publicConfigResponseSchema.safeParse(response.body).success).toBe(true);
    expect(response.body.data.brand.name).toEqual({ en: 'SevaSadan', hi: 'सेवासदन' });
    expect(response.body.data.brand.subtitle.hi).toBe('बिहारी जी मित्र मंडल');
  });
});

describe('errors', () => {
  it('returns a JSON error with a request id for unknown routes', async () => {
    const response = await request(app).get('/api/v1/nothing-here');
    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.headers['x-request-id']).toBeTruthy();
  });

  it('hides the documentation unless it is enabled', async () => {
    expect((await request(app).get('/docs/')).status).toBe(404);
  });
});
