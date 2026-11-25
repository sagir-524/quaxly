import { z } from 'zod';

/**
 * Single source of truth for the server's environment variables.
 * Every value read through AppConfigService is validated against this schema at startup.
 */
export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  OPENAPI_ENABLED: z.stringbool().default(true),
});

export type Env = z.infer<typeof envSchema>;
