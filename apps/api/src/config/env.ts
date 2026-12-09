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
    SENTRY_DSN: optionalUrl,
    GIT_SHA: optionalString,
    ENABLE_DOCS: booleanFlag,
    DOCS_USER: optionalString,
    DOCS_PASSWORD: optionalString,
    PUBLIC_API_URL: optionalUrl,
    RENDER_EXTERNAL_URL: optionalUrl,
  })
  .superRefine((env, ctx) => {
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
