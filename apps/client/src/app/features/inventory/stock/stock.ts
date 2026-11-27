import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeftRight,
  lucideBellRing,
  lucideEllipsis,
  lucideHistory,
  lucidePackageCheck,
  lucideSlidersHorizontal,
  lucideX,
} from '@ng-icons/lucide';
import {
  STOCK_AVAILABILITIES,
  STOCK_SORT_COLUMNS,
  type StockLevel,
} from '@quaxly/shared';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import type { Observable } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Can } from '../../../shared/directives/can.directive';
import { ListPagination } from '../../../shared/list/list-pagination/list-pagination';
import { injectListQuery, isUuid } from '../../../shared/list/list-query';
import { SearchInput } from '../../../shared/list/search-input/search-input';
import { SortHeader } from '../../../shared/list/sort-header/sort-header';
import { WarehousesApiService } from '../warehouses/warehouses-api.service';
import { injectStockActions } from './stock-actions';
import { StockApiService } from './stock-api.service';
import { AVAILABILITY_LABELS } from './stock-labels';
import { filterLabel } from './stock-pickers';

/** Stock on hand per item and warehouse: search, filter, sort; adjust, request transfers. */
@Component({
  selector: 'app-stock',
  imports: [
    PageHeader,
    DatePipe,
    DecimalPipe,
    RouterLink,
    NgIcon,
    Can,
    SearchInput,
    SortHeader,
    ListPagination,
    HlmBadgeImports,
    HlmButtonImports,
    HlmDropdownMenuImports,
    HlmEmptyImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HlmTableImports,
  ],
  providers: [
    provideIcons({
      lucideArrowLeftRight,
      lucideBellRing,
      lucideEllipsis,
      lucideHistory,
      lucidePackageCheck,
      lucideSlidersHorizontal,
      lucideX,
    }),
  ],
  templateUrl: './stock.html',
  styleUrl: './stock.css',
})
export class Stock {
  private readonly auth = inject(AuthService);
  private readonly actions = injectStockActions();

  protected readonly list = injectListQuery({
    sortColumns: STOCK_SORT_COLUMNS,
    defaultSort: 'productName',
    filters: {
      warehouseId: isUuid,
      productBrandId: isUuid,
      productId: isUuid,
      availability: STOCK_AVAILABILITIES,
    },
  });
  protected readonly levels = inject(StockApiService).levels(() =>
    this.list.params(),
  );
  protected readonly warehouses = inject(WarehousesApiService).all();

  /** Label of the item or product the list is narrowed to (from a link). */
  protected readonly filteredItem = computed(() =>
    filterLabel(this.list.filters(), this.levels.value()?.items[0]?.productBrand),
  );

  protected readonly canManage = computed(() => this.auth.can('stock.manage'));
  protected readonly canRequestTransfer = computed(() =>
    this.auth.can('stock-transfers.request'),
  );
  protected readonly availabilities = STOCK_AVAILABILITIES;
  protected readonly availabilityLabels = AVAILABILITY_LABELS;
  protected readonly skeletonRows = [1, 2, 3, 4, 5];

  protected adjust(level?: StockLevel): void {
    this.afterSave(this.actions.adjust(contextOf(level)));
  }

  protected setReorderLevel(level: StockLevel): void {
    this.afterSave(this.actions.reorderLevel(level));
  }

  protected clearItemFilter(): void {
    this.list.setFilter('productBrandId', undefined);
    this.list.setFilter('productId', undefined);
  }

  private afterSave(saved: Observable<boolean>): void {
    saved.subscribe((done) => {
      if (done) this.levels.reload();
    });
  }
}

const contextOf = (level?: StockLevel) =>
  level ? { warehouseId: level.warehouse.id, item: level.productBrand } : {};
