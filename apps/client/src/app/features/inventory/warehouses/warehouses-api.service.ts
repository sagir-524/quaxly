import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type {
  SaveWarehouseRequest,
  Warehouse,
  WarehouseList,
  WarehouseSortColumn,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';
import { queryParams } from '../../../shared/list/http-params';
import type { ListQueryParams } from '../../../shared/list/list-query';

const API = '/api/warehouses';

/** Warehouses. GET → httpResource, mutations → Observable (angular-data-access.md). */
@Service()
export class WarehousesApiService {
  private readonly http = inject(HttpClient);

  /** Call from an injection context; refetches whenever `query()` changes. */
  list(
    query: () => ListQueryParams<WarehouseSortColumn> & { status?: string },
  ): HttpResourceRef<WarehouseList | undefined> {
    return httpResource<WarehouseList>(() => ({
      url: API,
      params: queryParams({ ...query() }),
    }));
  }

  /** 409: name taken. */
  create(body: SaveWarehouseRequest): Observable<Warehouse> {
    return this.http.post<Warehouse>(API, body);
  }

  /** 404: gone; 409: name taken. */
  update(id: string, body: SaveWarehouseRequest): Observable<Warehouse> {
    return this.http.patch<Warehouse>(`${API}/${id}`, body);
  }

  setStatus(id: string, active: boolean): Observable<Warehouse> {
    return this.http.patch<Warehouse>(`${API}/${id}/status`, { active });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
