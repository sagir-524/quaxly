import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type {
  SaveSupplierRequest,
  Supplier,
  SupplierList,
  SupplierSortColumn,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';
import { queryParams } from '../../../shared/list/http-params';
import type { ListQueryParams } from '../../../shared/list/list-query';

const API = '/api/suppliers';

/** Suppliers. GET → httpResource, mutations → Observable (angular-data-access.md). */
@Service()
export class SuppliersApiService {
  private readonly http = inject(HttpClient);

  /** Call from an injection context; refetches whenever `query()` changes. */
  list(
    query: () => ListQueryParams<SupplierSortColumn> & { status?: string },
  ): HttpResourceRef<SupplierList | undefined> {
    return httpResource<SupplierList>(() => ({
      url: API,
      params: queryParams({ ...query() }),
    }));
  }

  /** 409: name taken. */
  create(body: SaveSupplierRequest): Observable<Supplier> {
    return this.http.post<Supplier>(API, body);
  }

  /** 404: gone; 409: name taken. */
  update(id: string, body: SaveSupplierRequest): Observable<Supplier> {
    return this.http.patch<Supplier>(`${API}/${id}`, body);
  }

  setStatus(id: string, active: boolean): Observable<Supplier> {
    return this.http.patch<Supplier>(`${API}/${id}/status`, { active });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
