import { z } from 'zod';
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './constants';

export { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from './constants';

/**
 * Trimmed and lowercased, then validated: emails are stored and compared lowercased.
 * (Trim must come first: `z.email().trim()` would reject surrounding spaces.)
 */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .meta({ format: 'email', maxLength: 254 }) // keeps OpenAPI docs accurate
  .pipe(z.email().max(254));

export const newPasswordSchema = z
  .string()
  .min(
    PASSWORD_MIN_LENGTH,
    `Password must be at least ${PASSWORD_MIN_LENGTH} characters`,
  )
  .max(PASSWORD_MAX_LENGTH);

export const personNameSchema = z.string().trim().min(1).max(100);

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
