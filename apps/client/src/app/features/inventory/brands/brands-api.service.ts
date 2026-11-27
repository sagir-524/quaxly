import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type {
  SaveBrandRequest,
  Brand,
  BrandList,
  BrandSortColumn,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';
import { queryParams } from '../../../shared/list/http-params';
import type { ListQueryParams } from '../../../shared/list/list-query';

const API = '/api/brands';

/** Brands. GET → httpResource, mutations → Observable (angular-data-access.md). */
@Service()
export class BrandsApiService {
  private readonly http = inject(HttpClient);

  /** Call from an injection context; refetches whenever `query()` changes. */
  list(
    query: () => ListQueryParams<BrandSortColumn> & { status?: string },
  ): HttpResourceRef<BrandList | undefined> {
    return httpResource<BrandList>(() => ({
      url: API,
      params: queryParams({ ...query() }),
    }));
  }

  /** 409: name taken. */
  create(body: SaveBrandRequest): Observable<Brand> {
    return this.http.post<Brand>(API, body);
  }

  /** 404: gone; 409: name taken. */
  update(id: string, body: SaveBrandRequest): Observable<Brand> {
    return this.http.patch<Brand>(`${API}/${id}`, body);
  }

  setStatus(id: string, active: boolean): Observable<Brand> {
    return this.http.patch<Brand>(`${API}/${id}/status`, { active });
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
