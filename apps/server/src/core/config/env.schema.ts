import { z } from 'zod';

const secret = z
  .string()
  .min(32, 'must be at least 32 characters (use `openssl rand -base64 48`)');

/**
 * Single source of truth for the server's environment variables.
 * Every value read through AppConfigService is validated against this schema at startup.
 */
export const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    OPENAPI_ENABLED: z.stringbool().default(true),

    /** Public URL of the client app; used to build links in emails. */
    APP_URL: z.url({ protocol: /^https?$/ }),

    JWT_ACCESS_SECRET: secret,
    JWT_REFRESH_SECRET: secret,
    JWT_ACCESS_TTL_SECONDS: z.coerce.number().int().positive().default(900),
    JWT_REFRESH_TTL_SECONDS: z.coerce
      .number()
      .int()
      .positive()
      .default(60 * 60 * 24 * 7),
    /** Defaults to true in production. */
    COOKIE_SECURE: z.stringbool().optional(),
    COOKIE_DOMAIN: z.string().min(1).optional(),

    /** `smtp://user:pass@host:587` or `smtps://user:pass@host:465`. */
    SMTP_URL: z.url({ protocol: /^smtps?$/ }),
    MAIL_FROM: z.string().min(3),

    INVITE_TTL_HOURS: z.coerce.number().int().positive().default(72),
    /** How long a password reset link stays valid. */
    PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().positive().default(30),
  })
  .refine((env) => env.JWT_ACCESS_SECRET !== env.JWT_REFRESH_SECRET, {
    message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ',
    path: ['JWT_REFRESH_SECRET'],
  });

export type Env = z.infer<typeof envSchema>;
