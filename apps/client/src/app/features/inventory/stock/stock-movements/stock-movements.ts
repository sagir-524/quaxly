import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowLeft, lucideArrowRight, lucideHistory, lucideX } from '@ng-icons/lucide';
import {
  formatTransferNumber,
  STOCK_MOVEMENT_SORT_COLUMNS,
  STOCK_MOVEMENT_TYPES,
} from '@quaxly/shared';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import { ListPagination } from '../../../../shared/list/list-pagination/list-pagination';
import { injectListQuery, isUuid } from '../../../../shared/list/list-query';
import { SortHeader } from '../../../../shared/list/sort-header/sort-header';
import { WarehousesApiService } from '../../warehouses/warehouses-api.service';
import { StockApiService } from '../stock-api.service';
import { ADJUSTMENT_REASON_LABELS, MOVEMENT_TYPE_LABELS } from '../stock-labels';
import { filterLabel, itemName } from '../stock-pickers';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (value: string) =>
  DATE.test(value) && !Number.isNaN(new Date(`${value}T00:00:00`).getTime());

/** Start of a local calendar day ("2026-11-28"), `days` later, as an ISO instant. */
function localDayStart(day: string, days = 0): string {
  const date = new Date(`${day}T00:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

/** The stock ledger: every adjustment and transfer, newest first. */
@Component({
  selector: 'app-stock-movements',
  imports: [
    PageHeader,
    DatePipe,
    DecimalPipe,
    RouterLink,
    NgIcon,
    SortHeader,
    ListPagination,
    HlmBadgeImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmInputImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HlmTableImports,
  ],
  providers: [provideIcons({ lucideArrowLeft, lucideArrowRight, lucideHistory, lucideX })],
  templateUrl: './stock-movements.html',
  styleUrl: './stock-movements.css',
})
export class StockMovements {
  protected readonly list = injectListQuery({
    sortColumns: STOCK_MOVEMENT_SORT_COLUMNS,
    defaultSort: 'createdAt',
    defaultOrder: 'desc',
    filters: {
      warehouseId: isUuid,
      productBrandId: isUuid,
      productId: isUuid,
      type: STOCK_MOVEMENT_TYPES,
      from: isDate,
      to: isDate,
    },
  });

  /** The URL holds calendar days; the API takes instants (the end day is inclusive). */
  private readonly params = computed(() => {
    const { from, to, ...params } = this.list.params();
    return {
      ...params,
      from: from ? localDayStart(from) : undefined,
      to: to ? localDayStart(to, 1) : undefined,
    };
  });
  protected readonly movements = inject(StockApiService).movements(() =>
    this.params(),
  );
  protected readonly warehouses = inject(WarehousesApiService).all();

  /** Label of the item or product the ledger is narrowed to (from a link). */
  protected readonly filteredItem = computed(() =>
    filterLabel(this.list.filters(), this.movements.value()?.items[0]?.productBrand),
  );

  protected readonly types = STOCK_MOVEMENT_TYPES;
  protected readonly typeLabels = MOVEMENT_TYPE_LABELS;
  protected readonly reasonLabels = ADJUSTMENT_REASON_LABELS;
  protected readonly itemName = itemName;
  protected readonly transferNumber = formatTransferNumber;
  protected readonly skeletonRows = [1, 2, 3, 4, 5];

  protected clearItemFilter(): void {
    this.list.setFilter('productBrandId', undefined);
    this.list.setFilter('productId', undefined);
  }

  protected setDay(name: 'from' | 'to', event: Event): void {
    this.list.setFilter(name, (event.target as HTMLInputElement).value || undefined);
  }
}
