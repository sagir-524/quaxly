import { computed, type Signal, type WritableSignal } from '@angular/core';
import { DEFAULT_PAGE_SIZE, type SortOrder } from '@quaxly/shared';
import { linkedQueryParam } from 'ngxtension/linked-query-param';

export interface ListQueryConfig<S extends string, F extends string> {
  readonly sortColumns: readonly S[];
  readonly defaultSort: S;
  readonly defaultOrder?: SortOrder;
  /**
   * Accepted values per filter param: a list (e.g. `status: ['active', 'disabled']`)
   * or a check (e.g. "is a UUID").
   */
  readonly filters?: Readonly<
    Record<F, readonly string[] | ((value: string) => boolean)>
  >;
  readonly pageSize?: number;
}

export interface ListQueryParams<S extends string> {
  q?: string;
  sort: S;
  order: SortOrder;
  page: number;
  pageSize: number;
}

export interface ListQuery<S extends string, F extends string> {
  readonly q: Signal<string>;
  readonly sort: Signal<S>;
  readonly order: Signal<SortOrder>;
  readonly page: Signal<number>;
  readonly filters: Signal<Partial<Record<F, string>>>;
  /** The API query: search, sort, page and filters. */
  readonly params: Signal<ListQueryParams<S> & Partial<Record<F, string>>>;
  /** True when a search or filter narrows the list (for "no results" vs "empty"). */
  readonly isFiltered: Signal<boolean>;
  setSearch(q: string): void;
  setFilter(name: F, value: string | undefined): void;
  /** Same column: flip the order. Another column: sort by it ascending. */
  toggleSort(column: S): void;
  setPage(page: number): void;
}

/** URL updates replace the history entry, so typing a search doesn't flood back/forward. */
const NAV = { replaceUrl: true } as const;

/**
 * List state (search, filters, sort, page) kept in the URL's query params with
 * ngxtension's `linkedQueryParam`, so it survives reloads, can be shared as a link,
 * and works with back/forward. Unknown or invalid values fall back to the defaults,
 * and defaults are left out of the URL. Changing the search, a filter or the sort
 * goes back to page 1; the writes in one call are coalesced into one navigation.
 * Call in an injection context (a component field).
 */
export function injectListQuery<S extends string, F extends string = never>(
  config: ListQueryConfig<S, F>,
): ListQuery<S, F> {
  const defaultOrder = config.defaultOrder ?? 'asc';
  const pageSize = config.pageSize ?? DEFAULT_PAGE_SIZE;

  // Always `set()` concrete values: `set(null)` would leave the signal null until
  // the navigation lands. `stringify` drops defaults from the URL instead.
  const q = linkedQueryParam<string>('q', {
    ...NAV,
    parse: (v) => (v ?? '').trim(),
    stringify: (v) => v.trim() || null,
  });
  const sort = linkedQueryParam<S>('sort', {
    ...NAV,
    parse: (v) =>
      v && (config.sortColumns as readonly string[]).includes(v)
        ? (v as S)
        : config.defaultSort,
    stringify: (v) => (v === config.defaultSort ? null : v),
  });
  const order = linkedQueryParam<SortOrder>('order', {
    ...NAV,
    parse: (v) => (v === 'asc' || v === 'desc' ? v : defaultOrder),
    stringify: (v) => (v === defaultOrder ? null : v),
  });
  const page = linkedQueryParam<number>('page', {
    ...NAV,
    parse: (v) => {
      const n = Number(v);
      return Number.isInteger(n) && n > 0 ? n : 1;
    },
    stringify: (v) => (v > 1 ? v : null),
  });

  const filterParams = {} as Record<F, WritableSignal<string | undefined>>;
  for (const [name, accepts] of Object.entries(config.filters ?? {}) as [
    F,
    readonly string[] | ((value: string) => boolean),
  ][]) {
    filterParams[name] = linkedQueryParam<string | undefined>(name, {
      ...NAV,
      parse: (v) =>
        v && (typeof accepts === 'function' ? accepts(v) : accepts.includes(v))
          ? v
          : undefined,
      stringify: (v) => v || null,
    });
  }

  const filters = computed(() => {
    const values: Partial<Record<F, string>> = {};
    for (const name of Object.keys(filterParams) as F[]) {
      const value = filterParams[name]();
      if (value) values[name] = value;
    }
    return values;
  });

  return {
    q: q.asReadonly(),
    sort: sort.asReadonly(),
    order: order.asReadonly(),
    page: page.asReadonly(),
    filters,
    params: computed(() => ({
      ...filters(),
      q: q() || undefined,
      sort: sort(),
      order: order(),
      page: page(),
      pageSize,
    })),
    isFiltered: computed(() => !!q() || Object.keys(filters()).length > 0),
    setSearch: (value) => {
      q.set(value.trim());
      page.set(1);
    },
    setFilter: (name, value) => {
      filterParams[name].set(value || undefined);
      page.set(1);
    },
    toggleSort: (column) => {
      order.set(
        sort() === column ? (order() === 'asc' ? 'desc' : 'asc') : 'asc',
      );
      sort.set(column);
      page.set(1);
    },
    setPage: (value) => page.set(value > 1 ? value : 1),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Filter check for id params. */
export const isUuid = (value: string) => UUID.test(value);
