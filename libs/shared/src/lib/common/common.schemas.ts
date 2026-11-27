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

/** Trimmed; an empty string becomes null before the inner schema runs. */
export const blankToNull = <T extends z.ZodMiniType<unknown, string>>(inner: T) =>
  z.nullable(
    z.pipe(
      z.pipe(
        z.string().check(z.trim()),
        z.transform((v: string) => (v === '' ? null : v)),
      ),
      z.nullable(inner),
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

/** Optional contact email (blank → null). */
export const optionalEmailSchema = blankToNull(
  z
    .email('Enter a valid email address.')
    .check(z.maxLength(254, 'Use at most 254 characters.')),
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
  /** Machine-readable reason, e.g. `AuthzErrorCode` on 403 responses. */
  code?: string;
}

// ── Money ────────────────────────────────────────────────────────────────────

/**
 * A money amount in the app currency, as a decimal string ("120" or "120.50"):
 * strings keep amounts exact (no float rounding). Responses always have 2 decimals.
 */
export const moneySchema = z
  .string()
  .check(
    z.trim(),
    z.minLength(1, { error: 'Enter an amount.', abort: true }),
    z.regex(/^\d{1,12}(\.\d{1,2})?$/, 'Enter an amount like 120 or 120.50.'),
  );
export type Money = z.infer<typeof moneySchema>;

/** `{ id, name }` of a related record. */
export const namedRefSchema = named(
  z.object({ id: z.uuid(), name: z.string() }),
  'NamedRef',
);
export type NamedRef = z.infer<typeof namedRefSchema>;

// ── Soft-deletable records ───────────────────────────────────────────────────

/** Derived from `deactivatedAt`: deactivated records are soft-deleted (and reversible). */
export const recordStatusSchema = z.enum(['active', 'deactivated']);
export type RecordStatus = z.infer<typeof recordStatusSchema>;

/** PATCH /api/<records>/:id/status */
export const updateStatusRequestSchema = named(
  z.object({ active: z.boolean() }),
  'UpdateStatusRequest',
);
export type UpdateStatusRequest = z.input<typeof updateStatusRequestSchema>;

// ── Lists: search, sort, pagination ─────────────────────────────────────────

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const sortOrderSchema = z.enum(['asc', 'desc']);
export type SortOrder = z.infer<typeof sortOrderSchema>;

/** Free-text search: trimmed; empty means no search. */
export const searchQuerySchema = z.optional(
  z.pipe(
    z.string().check(z.trim(), z.maxLength(100, 'Use at most 100 characters.')),
    z.transform((v: string) => (v === '' ? undefined : v)),
  ),
);

/** `page` / `pageSize` query params (strings in the URL, numbers after parsing). */
export const pageQueryShape = {
  page: z._default(z.coerce.number().check(z.int(), z.minimum(1)), 1),
  pageSize: z._default(
    z.coerce.number().check(z.int(), z.minimum(1), z.maximum(MAX_PAGE_SIZE)),
    DEFAULT_PAGE_SIZE,
  ),
};

/** Query params of a list endpoint sortable by `columns`. */
export function listQueryShape<const T extends readonly [string, ...string[]]>(
  columns: T,
  defaultSort: T[number],
  defaultOrder: SortOrder = 'asc',
) {
  return {
    q: searchQuerySchema,
    sort: z._default(z.enum(columns), defaultSort as never),
    order: z._default(sortOrderSchema, defaultOrder),
    ...pageQueryShape,
  };
}

/** A page of results. */
export function paginatedSchema<T extends z.ZodMiniType>(item: T, id: string) {
  return named(
    z.object({
      items: z.array(item),
      total: z.number().check(z.int(), z.nonnegative()),
      page: z.number().check(z.int(), z.minimum(1)),
      pageSize: z.number().check(z.int(), z.minimum(1)),
    }),
    id,
  );
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
