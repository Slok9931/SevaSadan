import { z } from 'zod';

const emptyToUndefined = (value: unknown) => (value === '' ? undefined : value);
const optionalString = z.preprocess(emptyToUndefined, z.string().optional());
const optionalUrl = z.preprocess(emptyToUndefined, z.string().url().optional());
const booleanFlag = z
  .enum(['true', 'false'])
  .default('false')
  .transform((value) => value === 'true');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(8080),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    MONGODB_URI: z.string().min(1, 'is required'),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((value) =>
        value
          .split(',')
          .map((origin) => origin.trim())
          .filter(Boolean),
      ),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(1),
    JWT_ACCESS_SECRET: z.string().min(32, 'must be at least 32 characters'),
    OTP_SECRET: z.string().min(32, 'must be at least 32 characters'),
    ID_HASH_SECRET: z.string().min(32, 'must be at least 32 characters'),
    WEB_BASE_URL: z.string().url().default('http://localhost:5173'),
    MAINTENANCE_TOKEN: z.preprocess(emptyToUndefined, z.string().min(24).optional()),
    RAZORPAY_KEY_ID: optionalString,
    RAZORPAY_KEY_SECRET: optionalString,
    RAZORPAY_WEBHOOK_SECRET: optionalString,
    GOOGLE_CLIENT_ID: optionalString,
    EMAIL_PROVIDER: z.enum(['console', 'brevo', 'resend']).default('console'),
    EMAIL_FROM_ADDRESS: z.string().email().default('no-reply@example.com'),
    EMAIL_FROM_NAME: z.string().min(1).default('SevaSadan'),
    BREVO_API_KEY: optionalString,
    RESEND_API_KEY: optionalString,
    SENTRY_DSN: optionalUrl,
    GIT_SHA: optionalString,
    ENABLE_DOCS: booleanFlag,
    DOCS_USER: optionalString,
    DOCS_PASSWORD: optionalString,
    PUBLIC_API_URL: optionalUrl,
    RENDER_EXTERNAL_URL: optionalUrl,
  })
  .superRefine((env, ctx) => {
    if (Boolean(env.RAZORPAY_KEY_ID) !== Boolean(env.RAZORPAY_KEY_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['RAZORPAY_KEY_SECRET'],
        message: 'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set together',
      });
    }
    if (env.EMAIL_PROVIDER === 'brevo' && !env.BREVO_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['BREVO_API_KEY'],
        message: 'is required when EMAIL_PROVIDER is brevo',
      });
    }
    if (env.EMAIL_PROVIDER === 'resend' && !env.RESEND_API_KEY) {
      ctx.addIssue({
        code: 'custom',
        path: ['RESEND_API_KEY'],
        message: 'is required when EMAIL_PROVIDER is resend',
      });
    }
    if (env.NODE_ENV === 'production' && env.EMAIL_PROVIDER === 'console') {
      ctx.addIssue({
        code: 'custom',
        path: ['EMAIL_PROVIDER'],
        message: 'the console provider only prints codes and cannot be used in production',
      });
    }
    if (
      env.NODE_ENV === 'production' &&
      env.ENABLE_DOCS &&
      (!env.DOCS_USER || !env.DOCS_PASSWORD)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['DOCS_PASSWORD'],
        message: 'DOCS_USER and DOCS_PASSWORD are required when docs are enabled in production',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Validates raw environment variables. Throws one readable error listing every problem. */
export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  return result.data;
}

let cached: Env | undefined;

/** Validated environment, parsed once on first use. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
