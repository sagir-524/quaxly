import { z } from 'zod';
import { Env, envSchema } from './env.schema';

/** Used as the `validate` hook of ConfigModule: fails fast with a readable error. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}
