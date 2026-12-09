import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

const base = { MONGODB_URI: 'mongodb://localhost/test' };

describe('parseEnv', () => {
  it('applies defaults and splits the CORS list', () => {
    const env = parseEnv({ ...base, CORS_ORIGINS: 'http://a.test, http://b.test' });
    expect(env.PORT).toBe(8080);
    expect(env.CORS_ORIGINS).toEqual(['http://a.test', 'http://b.test']);
    expect(env.ENABLE_DOCS).toBe(false);
  });

  it('treats empty optional values as missing', () => {
    expect(parseEnv({ ...base, SENTRY_DSN: '', DOCS_USER: '' }).SENTRY_DSN).toBeUndefined();
  });

  it('reports every problem at once', () => {
    expect(() => parseEnv({ PORT: 'abc' })).toThrow(
      /MONGODB_URI[\s\S]*PORT|PORT[\s\S]*MONGODB_URI/,
    );
  });

  it('requires docs credentials in production', () => {
    expect(() => parseEnv({ ...base, NODE_ENV: 'production', ENABLE_DOCS: 'true' })).toThrow(
      /DOCS_USER/,
    );
    expect(
      parseEnv({
        ...base,
        NODE_ENV: 'production',
        ENABLE_DOCS: 'true',
        DOCS_USER: 'a',
        DOCS_PASSWORD: 'b',
      }).ENABLE_DOCS,
    ).toBe(true);
  });
});
