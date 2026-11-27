function pgError(err: unknown): { code?: string; constraint?: string } {
  const cause = (err as { cause?: unknown })?.cause ?? err;
  return (cause ?? {}) as { code?: string; constraint?: string };
}

/**
 * True for a Postgres unique-constraint violation (code 23505), possibly wrapped by Drizzle.
 * With `constraint`, only when that constraint (or unique index) was violated.
 */
export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const e = pgError(err);
  return e.code === '23505' && (!constraint || e.constraint === constraint);
}

/**
 * True for a Postgres foreign-key violation, possibly wrapped by Drizzle: 23503, or
 * 23001 (`restrict_violation`), which deleting a row referenced by an
 * `ON DELETE RESTRICT` key raises instead.
 */
export function isForeignKeyViolation(err: unknown): boolean {
  const { code } = pgError(err);
  return code === '23503' || code === '23001';
}

/**
 * True for a Postgres check-constraint violation (code 23514), possibly wrapped by
 * Drizzle. With `constraint`, only when that check constraint was violated.
 */
export function isCheckViolation(err: unknown, constraint?: string): boolean {
  const e = pgError(err);
  return e.code === '23514' && (!constraint || e.constraint === constraint);
}
