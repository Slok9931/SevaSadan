import { describe, expect, it } from 'vitest';
import { parseEnv } from './env';

const secret = 'x'.repeat(32);
const base = {
  MONGODB_URI: 'mongodb://localhost/test',
  JWT_ACCESS_SECRET: secret,
  OTP_SECRET: secret,
  ID_HASH_SECRET: secret,
};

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

  it('requires a key for the chosen email provider and forbids console mail in production', () => {
    expect(() => parseEnv({ ...base, EMAIL_PROVIDER: 'brevo' })).toThrow(/BREVO_API_KEY/);
    expect(() => parseEnv({ ...base, NODE_ENV: 'production' })).toThrow(/console provider/);
    expect(
      parseEnv({ ...base, EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 're_test' }).EMAIL_PROVIDER,
    ).toBe('resend');
  });

  it('requires a long secret for signing sessions', () => {
    expect(() => parseEnv({ ...base, JWT_ACCESS_SECRET: 'short' })).toThrow(/JWT_ACCESS_SECRET/);
  });

  it('requires docs credentials in production', () => {
    const production = {
      ...base,
      NODE_ENV: 'production',
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 'key',
      ENABLE_DOCS: 'true',
    };
    expect(() => parseEnv(production)).toThrow(/DOCS_USER/);
    expect(parseEnv({ ...production, DOCS_USER: 'a', DOCS_PASSWORD: 'b' }).ENABLE_DOCS).toBe(true);
  });
});
