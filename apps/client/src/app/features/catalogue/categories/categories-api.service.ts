import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import {
  MAX_PAGE_SIZE,
  type Category,
  type CategoryList,
  type CategorySortColumn,
  type SaveCategoryRequest,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';
import { queryParams } from '../../../shared/list/http-params';
import type { ListQueryParams } from '../../../shared/list/list-query';

const API = '/api/categories';

/** Product categories. GET → httpResource, mutations → Observable (angular-data-access.md). */
@Service()
export class CategoriesApiService {
  private readonly http = inject(HttpClient);

  /** Call from an injection context; refetches whenever `query()` changes. */
  list(
    query: () => ListQueryParams<CategorySortColumn> & {
      status?: string;
      parentId?: string;
    },
  ): HttpResourceRef<CategoryList | undefined> {
    return httpResource<CategoryList>(() => ({
      url: API,
      params: queryParams({ ...query() }),
    }));
  }

  /** Every category (first page of the API's maximum size), for pickers and filters. */
  all(): HttpResourceRef<CategoryList | undefined> {
    return httpResource<CategoryList>(() => ({
      url: API,
      params: { sort: 'name', pageSize: MAX_PAGE_SIZE },
    }));
  }

  /** 400: parent not found; 409: name taken under that parent. */
  create(body: SaveCategoryRequest): Observable<Category> {
    return this.http.post<Category>(API, body);
  }

  /** 400: bad parent (itself or a subcategory); 404: gone; 409: name taken. */
  update(id: string, body: SaveCategoryRequest): Observable<Category> {
    return this.http.patch<Category>(`${API}/${id}`, body);
  }

  setStatus(id: string, active: boolean): Observable<Category> {
    return this.http.patch<Category>(`${API}/${id}/status`, { active });
  }

  /** 409: it has subcategories. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
