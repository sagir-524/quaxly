import {
  asc,
  desc,
  type AnyColumn,
  isNotNull,
  isNull,
  type SQL,
  sql,
} from 'drizzle-orm';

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

/**
 * WHERE for a `status` filter derived from a `deactivatedAt` column; undefined
 * (no condition) when no status is given.
 */
export function statusFilter(
  deactivatedAt: AnyColumn,
  status: 'active' | 'deactivated' | undefined,
): SQL | undefined {
  if (status === 'active') return isNull(deactivatedAt);
  if (status === 'deactivated') return isNotNull(deactivatedAt);
  return undefined;
}
