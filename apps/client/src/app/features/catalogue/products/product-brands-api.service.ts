import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import {
  MAX_PAGE_SIZE,
  type CreateProductBrandRequest,
  type ProductBrand,
  type ProductBrandList,
  type UpdateProductBrandRequest,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';
import { queryParams } from '../../../shared/list/http-params';

const API = '/api/product-brands';

/** Product-brand items (what we sell, with our sell price). */
@Service()
export class ProductBrandsApiService {
  private readonly http = inject(HttpClient);

  /** All brand items of a product, by brand name; refetches when `productId()` changes. */
  forProduct(
    productId: () => string | undefined,
  ): HttpResourceRef<ProductBrandList | undefined> {
    return httpResource<ProductBrandList>(() => {
      const id = productId();
      return id
        ? {
            url: API,
            params: { productId: id, sort: 'brandName', pageSize: MAX_PAGE_SIZE },
          }
        : undefined;
    });
  }

  /**
   * Active brand items matching `q()` (product, brand or SKU), by product name: one
   * page of the API's maximum size, for pickers. Idle while `enabled()` is false.
   */
  search(
    q: () => string,
    enabled: () => boolean = () => true,
  ): HttpResourceRef<ProductBrandList | undefined> {
    return httpResource<ProductBrandList>(() =>
      enabled()
        ? {
            url: API,
            params: queryParams({
              q: q() || undefined,
              status: 'active',
              sort: 'productName',
              pageSize: MAX_PAGE_SIZE,
            }),
          }
        : undefined,
    );
  }

  /** 400: product or brand missing or deactivated; 409: brand already used, or SKU taken. */
  create(body: CreateProductBrandRequest): Observable<ProductBrand> {
    return this.http.post<ProductBrand>(API, body);
  }

  /** 404: gone; 409: SKU taken. */
  update(id: string, body: UpdateProductBrandRequest): Observable<ProductBrand> {
    return this.http.patch<ProductBrand>(`${API}/${id}`, body);
  }

  setStatus(id: string, active: boolean): Observable<ProductBrand> {
    return this.http.patch<ProductBrand>(`${API}/${id}/status`, { active });
  }

  /** Also deletes the item's supplier prices. */
  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
