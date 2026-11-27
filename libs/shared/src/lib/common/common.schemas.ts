import * as z from 'zod/mini';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './constants';

export {
  BIO_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from './constants';

// zod/mini (not classic zod): the client bundles these schemas for form validation,
// and mini tree-shakes to a few KB where classic zod adds ~90 KB gzipped.
// Messages are user-facing: the client forms show them, and the API returns them on 400.

/** Names a schema for the OpenAPI docs (`components.schemas.<id>`). */
export function named<T extends z.ZodMiniType>(schema: T, id: string): T {
  z.globalRegistry.add(schema, { id });
  return schema;
}

/** Required text: trimmed, with a friendly message when empty. */
export const requiredText = (emptyMessage: string, max: number) =>
  z
    .string()
    .check(
      z.trim(),
      z.minLength(1, { error: emptyMessage, abort: true }),
      z.maxLength(max, `Use at most ${max} characters.`),
    );

/** Optional text: trimmed, and an empty string becomes null. */
export const optionalText = (max: number) =>
  z.nullable(
    z.pipe(
      z
        .string()
        .check(z.trim(), z.maxLength(max, `Use at most ${max} characters.`)),
      z.transform((v: string) => (v === '' ? null : v)),
    ),
  );

/**
 * Trimmed and lowercased, then validated: emails are stored and compared lowercased.
 * (Trim must come first, or surrounding spaces would fail the email check.)
 */
export const emailSchema = z.pipe(
  z
    .string()
    .check(
      z.trim(),
      z.toLowerCase(),
      z.minLength(1, { error: 'Enter your email.', abort: true }),
    )
    .register(z.globalRegistry, { format: 'email', maxLength: 254 }), // keeps OpenAPI docs accurate
  z
    .email('Enter a valid email address.')
    .check(z.maxLength(254, 'Use at most 254 characters.')),
);

/** A password the user chooses (accepting an invitation, resetting it). */
export const newPasswordSchema = z
  .string()
  .check(
    z.minLength(1, { error: 'Enter a password.', abort: true }),
    z.minLength(
      PASSWORD_MIN_LENGTH,
      `Use at least ${PASSWORD_MIN_LENGTH} characters.`,
    ),
    z.maxLength(
      PASSWORD_MAX_LENGTH,
      `Use at most ${PASSWORD_MAX_LENGTH} characters.`,
    ),
  );

export const personNameSchema = requiredText('Enter your name.', 100);

/** Timestamps travel as ISO 8601 strings in JSON. */
export const isoDateTimeSchema = z.iso.datetime();
export type IsoDateTime = z.infer<typeof isoDateTimeSchema>;

/** The error body the API returns for failed requests (Nest's default shape). */
export interface ApiErrorResponse {
  statusCode: number;
  message: string | string[];
  error?: string;
  /** Present on 400 "Validation failed" responses: the Zod issues. */
  errors?: Array<{ path: PropertyKey[]; message: string; code: string }>;
}
