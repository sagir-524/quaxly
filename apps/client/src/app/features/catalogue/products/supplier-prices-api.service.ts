import {
  HttpClient,
  httpResource,
  type HttpResourceRef,
} from '@angular/common/http';
import { inject, Service } from '@angular/core';
import {
  MAX_PAGE_SIZE,
  type CreateSupplierPriceRequest,
  type SupplierPrice,
  type SupplierPriceList,
  type UpdateSupplierPriceRequest,
} from '@quaxly/shared';
import type { Observable } from 'rxjs';

const API = '/api/supplier-prices';

/** What suppliers charge us for a product-brand item. */
@Service()
export class SupplierPricesApiService {
  private readonly http = inject(HttpClient);

  /**
   * Every supplier's price for a brand item, cheapest first; refetches when
   * `productBrandId()` changes and stays idle while it's undefined.
   */
  forItem(
    productBrandId: () => string | undefined,
  ): HttpResourceRef<SupplierPriceList | undefined> {
    return httpResource<SupplierPriceList>(() => {
      const id = productBrandId();
      return id
        ? {
            url: API,
            params: { productBrandId: id, sort: 'costPrice', pageSize: MAX_PAGE_SIZE },
          }
        : undefined;
    });
  }

  /** 400: item or supplier missing or deactivated; 409: the supplier already has a price. */
  create(body: CreateSupplierPriceRequest): Observable<SupplierPrice> {
    return this.http.post<SupplierPrice>(API, body);
  }

  /** 404: gone. */
  update(
    id: string,
    body: UpdateSupplierPriceRequest,
  ): Observable<SupplierPrice> {
    return this.http.patch<SupplierPrice>(`${API}/${id}`, body);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${API}/${id}`);
  }
}
