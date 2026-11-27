import { asc, desc, type AnyColumn, type SQL, sql } from 'drizzle-orm';

/** Offset of a 1-based page. */
export const pageOffset = (page: number, pageSize: number) =>
  (page - 1) * pageSize;

/** `%term%` for ILIKE, with the LIKE wildcards in the term escaped. */
export const likePattern = (term: string) =>
  `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** ORDER BY for a sortable column, nulls last in both directions. */
export function orderBy(
  column: AnyColumn | SQL,
  order: 'asc' | 'desc',
): SQL {
  return order === 'asc'
    ? sql`${asc(column)} nulls last`
    : sql`${desc(column)} nulls last`;
}
