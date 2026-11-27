/** True for a Postgres unique-constraint violation (code 23505), possibly wrapped by Drizzle. */
export function isUniqueViolation(err: unknown): boolean {
  const cause = (err as { cause?: { code?: string } })?.cause ?? err;
  return (cause as { code?: string })?.code === '23505';
}
