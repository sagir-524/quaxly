import { HttpClient, httpResource, type HttpResourceRef } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type {
  ApproveStockTransferRequest,
  CancelStockTransferRequest,
  CreateStockTransferRequest,
  StockTransfer,
  StockTransferList,
  StockTransferSortColumn,
  StockTransferStepRequest,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';
import { queryParams } from '../../../shared/list/http-params';
import type { ListQueryParams } from '../../../shared/list/list-query';

const URL = '/api/stock-transfers';

export type TransferFilters = Partial<
  Record<'status' | 'warehouseId' | 'fromWarehouseId' | 'toWarehouseId' | 'productBrandId', string>
>;

/** The workflow steps after creation, each a POST to `/:id/<step>`. */
export type TransferStep = 'pickup' | 'deliver' | 'receive';

/** Stock transfer requests. GET → httpResource, mutations → Observable. */
@Service()
export class StockTransfersApiService {
  private readonly http = inject(HttpClient);

  /** Call from an injection context; refetches whenever `query()` changes. */
  list(
    query: () => ListQueryParams<StockTransferSortColumn> & TransferFilters,
  ): HttpResourceRef<StockTransferList | undefined> {
    return httpResource<StockTransferList>(() => ({
      url: URL,
      params: queryParams({ ...query() }),
    }));
  }

  /** One transfer with its items and history. Idle while `id()` is undefined. */
  get(id: () => string | undefined): HttpResourceRef<StockTransfer | undefined> {
    return httpResource<StockTransfer>(() => {
      const value = id();
      return value ? `${URL}/${value}` : undefined;
    });
  }

  /** 400: a warehouse or item missing or deactivated. */
  create(body: CreateStockTransferRequest): Observable<StockTransfer> {
    return this.http.post<StockTransfer>(URL, body);
  }

  /** 400: ETA not in the future; 409: not pending, or not enough stock to reserve. */
  approve(id: string, body: ApproveStockTransferRequest): Observable<StockTransfer> {
    return this.http.post<StockTransfer>(`${URL}/${id}/approve`, body);
  }

  /** Cancel or decline. 409: already picked up. */
  cancel(id: string, body: CancelStockTransferRequest): Observable<StockTransfer> {
    return this.http.post<StockTransfer>(`${URL}/${id}/cancel`, body);
  }

  /** 409: the transfer isn't in the status the step starts from. */
  step(
    id: string,
    step: TransferStep,
    body: StockTransferStepRequest = {},
  ): Observable<StockTransfer> {
    return this.http.post<StockTransfer>(`${URL}/${id}/${step}`, body);
  }
}
