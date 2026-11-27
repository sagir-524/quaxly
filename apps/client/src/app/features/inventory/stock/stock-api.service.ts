import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import {
  MAX_PAGE_SIZE,
  type AdjustStockRequest,
  type SetReorderLevelRequest,
  type StockLevel,
  type StockList,
  type StockMovement,
  type StockMovementList,
  type StockMovementSortColumn,
  type StockSortColumn,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';
import { queryParams } from '../../../shared/list/http-params';
import type { ListQueryParams } from '../../../shared/list/list-query';

const LEVELS = '/api/stock';
const MOVEMENTS = '/api/stock-movements';

type LevelFilters = Partial<
  Record<'warehouseId' | 'productBrandId' | 'productId' | 'brandId' | 'availability', string>
>;
type MovementFilters = Partial<
  Record<
    'warehouseId' | 'productBrandId' | 'productId' | 'transferId' | 'type' | 'from' | 'to',
    string
  >
>;

/** Stock levels and the movement ledger. GET → httpResource, mutations → Observable. */
@Service()
export class StockApiService {
  private readonly http = inject(HttpClient);

  /** Call from an injection context; refetches whenever `query()` changes. */
  levels(
    query: () => ListQueryParams<StockSortColumn> & LevelFilters,
  ): HttpResourceRef<StockList | undefined> {
    return httpResource<StockList>(() => ({
      url: LEVELS,
      params: queryParams({ ...query() }),
    }));
  }

  /**
   * Every level of a product's brand items (by brand, then warehouse, sorted here):
   * one page of the API's maximum size. Idle while `productId()` is undefined.
   */
  forProduct(
    productId: () => string | undefined,
  ): HttpResourceRef<StockList | undefined> {
    return httpResource<StockList>(() => {
      const id = productId();
      return id
        ? {
            url: LEVELS,
            params: { productId: id, sort: 'brandName', pageSize: MAX_PAGE_SIZE },
          }
        : undefined;
    });
  }

  /** The level of one item in one warehouse (an empty page when none was ever recorded). */
  level(
    key: () => { warehouseId: string; productBrandId: string } | undefined,
  ): HttpResourceRef<StockList | undefined> {
    return httpResource<StockList>(() => {
      const k = key();
      return k ? { url: LEVELS, params: { ...k, pageSize: 1 } } : undefined;
    });
  }

  /** Call from an injection context; refetches whenever `query()` changes. */
  movements(
    query: () => ListQueryParams<StockMovementSortColumn> & MovementFilters,
  ): HttpResourceRef<StockMovementList | undefined> {
    return httpResource<StockMovementList>(() => ({
      url: MOVEMENTS,
      params: queryParams({ ...query() }),
    }));
  }

  /** 400: warehouse or item missing or deactivated; 409: not enough stock. */
  adjust(body: AdjustStockRequest): Observable<StockMovement> {
    return this.http.post<StockMovement>(`${MOVEMENTS}/adjustments`, body);
  }

  setReorderLevel(body: SetReorderLevelRequest): Observable<StockLevel> {
    return this.http.put<StockLevel>(`${LEVELS}/reorder-level`, body);
  }
}
