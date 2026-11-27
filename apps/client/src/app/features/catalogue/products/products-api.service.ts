import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type {
  Product,
  ProductList,
  ProductSortColumn,
  SaveProductRequest,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';
import { queryParams } from '../../../shared/list/http-params';
import type { ListQueryParams } from '../../../shared/list/list-query';

const API = '/api/products';

/** Generic products. GET → httpResource, mutations → Observable (angular-data-access.md). */
@Service()
export class ProductsApiService {
  private readonly http = inject(HttpClient);

  /** Call from an injection context; refetches whenever `query()` changes. */
  list(
    query: () => ListQueryParams<ProductSortColumn> & {
      status?: string;
      categoryId?: string;
      brandId?: string;
    },
  ): HttpResourceRef<ProductList | undefined> {
    return httpResource<ProductList>(() => ({
      url: API,
      params: queryParams({ ...query() }),
    }));
  }

  /** One product; refetches when `id()` changes. 404 when it doesn't exist. */
  get(id: () => string | undefined): HttpResourceRef<Product | undefined> {
    return httpResource<Product>(() => {
      const value = id();
      return value ? `${API}/${value}` : undefined;
    });
  }

  /** 400: unknown category; 409: name taken. */
  create(body: SaveProductRequest): Observable<Product> {
    return this.http.post<Product>(API, body);
  }

  /** 400: unknown category; 404: gone; 409: name taken. */
  update(id: string, body: SaveProductRequest): Observable<Product> {
    return this.http.patch<Product>(`${API}/${id}`, body);
  }

  setStatus(id: string, active: boolean): Observable<Product> {
    return this.http.patch<Product>(`${API}/${id}/status`, { active });
  }

  /** Also deletes the product's brand items and their supplier prices. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
