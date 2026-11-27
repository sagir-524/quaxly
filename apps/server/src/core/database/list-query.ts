import type { Paginated, SortOrder } from '@quaxly/shared';
import {
  asc,
  desc,
  type AnyColumn,
  isNotNull,
  isNull,
  type SQL,
  sql,
} from 'drizzle-orm';

/**
 * Runs a list endpoint's page query and count query in parallel and assembles
 * the page. `rows` gets the LIMIT/OFFSET of the requested 1-based page; `total`
 * must use the same FROM/JOIN/WHERE as `rows`. `toItems` maps the rows (it may
 * be async, to load related data for just this page).
 */
export async function paginate<Row, Item>(
  { page, pageSize }: Pick<Paginated<Item>, 'page' | 'pageSize'>,
  query: {
    rows: (limit: number, offset: number) => PromiseLike<Row[]>;
    total: PromiseLike<{ total: number }[]>;
  },
  toItems: (rows: Row[]) => Item[] | Promise<Item[]>,
): Promise<Paginated<Item>> {
  const [rows, [{ total }]] = await Promise.all([
    query.rows(pageSize, (page - 1) * pageSize),
    query.total,
  ]);
  return { items: await toItems(rows), total, page, pageSize };
}

/**
 * ORDER BY the requested sort column, then by `tiebreaker` (a unique column)
 * so rows with equal sort values keep a stable order across pages.
 */
export function sortBy<S extends string>(
  columns: Record<S, AnyColumn | SQL>,
  { sort, order }: { sort: S; order: SortOrder },
  tiebreaker: AnyColumn,
): SQL[] {
  return [orderBy(columns[sort], order), asc(tiebreaker)];
}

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
