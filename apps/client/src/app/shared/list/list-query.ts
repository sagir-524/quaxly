import { computed, inject, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, type ParamMap, Router } from '@angular/router';
import { DEFAULT_PAGE_SIZE, type SortOrder } from '@quaxly/shared';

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

/**
 * List state (search, filters, sort, page) kept in the URL's query params, so it
 * survives reloads, can be shared as a link, and works with back/forward.
 * Unknown or invalid values fall back to the defaults. Changing the search or a
 * filter goes back to page 1. Call in an injection context (a component field).
 */
export function injectListQuery<S extends string, F extends string = never>(
  config: ListQueryConfig<S, F>,
): ListQuery<S, F> {
  const router = inject(Router);
  const route = inject(ActivatedRoute);
  const paramMap = toSignal(route.queryParamMap, {
    initialValue: route.snapshot.queryParamMap,
  });
  const defaultOrder = config.defaultOrder ?? 'asc';
  const pageSize = config.pageSize ?? DEFAULT_PAGE_SIZE;
  const filterNames = Object.keys(config.filters ?? {}) as F[];

  const read = (map: ParamMap) => {
    const sortParam = map.get('sort') as S | null;
    const orderParam = map.get('order');
    const pageParam = Number(map.get('page'));
    const filters: Partial<Record<F, string>> = {};
    for (const name of filterNames) {
      const value = map.get(name);
      const accepts = config.filters?.[name];
      if (
        value &&
        accepts &&
        (typeof accepts === 'function' ? accepts(value) : accepts.includes(value))
      ) {
        filters[name] = value;
      }
    }
    return {
      q: (map.get('q') ?? '').trim(),
      sort:
        sortParam && config.sortColumns.includes(sortParam)
          ? sortParam
          : config.defaultSort,
      order: (orderParam === 'asc' || orderParam === 'desc'
        ? orderParam
        : defaultOrder) as SortOrder,
      page: Number.isInteger(pageParam) && pageParam > 0 ? pageParam : 1,
      filters,
    };
  };

  const state = computed(() => read(paramMap()));

  const navigate = (patch: Record<string, string | number | null>) =>
    void router.navigate([], {
      relativeTo: route,
      queryParams: patch,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });

  return {
    q: computed(() => state().q),
    sort: computed(() => state().sort),
    order: computed(() => state().order),
    page: computed(() => state().page),
    filters: computed(() => state().filters),
    params: computed(() => {
      const s = state();
      return {
        ...s.filters,
        q: s.q || undefined,
        sort: s.sort,
        order: s.order,
        page: s.page,
        pageSize,
      };
    }),
    isFiltered: computed(
      () => !!state().q || Object.keys(state().filters).length > 0,
    ),
    setSearch: (q) => navigate({ q: q.trim() || null, page: null }),
    setFilter: (name, value) => navigate({ [name]: value || null, page: null }),
    toggleSort: (column) => {
      const s = state();
      const order: SortOrder =
        s.sort === column ? (s.order === 'asc' ? 'desc' : 'asc') : 'asc';
      navigate({ sort: column, order, page: null });
    },
    setPage: (page) => navigate({ page: page > 1 ? page : null }),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Filter check for id params. */
export const isUuid = (value: string) => UUID.test(value);
