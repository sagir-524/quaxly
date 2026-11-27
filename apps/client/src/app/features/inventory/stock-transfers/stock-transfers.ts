import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideArrowLeftRight, lucideArrowRight, lucidePlus } from '@ng-icons/lucide';
import {
  formatTransferNumber,
  STOCK_TRANSFER_SORT_COLUMNS,
  STOCK_TRANSFER_STATUSES,
} from '@quaxly/shared';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Can } from '../../../shared/directives/can.directive';
import { ListPagination } from '../../../shared/list/list-pagination/list-pagination';
import { injectListQuery, isUuid } from '../../../shared/list/list-query';
import { SearchInput } from '../../../shared/list/search-input/search-input';
import { SortHeader } from '../../../shared/list/sort-header/sort-header';
import { WarehousesApiService } from '../warehouses/warehouses-api.service';
import { TRANSFER_STATUS_BADGES, TRANSFER_STATUS_LABELS } from './stock-transfer-labels';
import { StockTransfersApiService } from './stock-transfers-api.service';

/** Transfer requests between warehouses: filter by status and warehouse, open one. */
@Component({
  selector: 'app-stock-transfers',
  imports: [
    PageHeader,
    DatePipe,
    RouterLink,
    NgIcon,
    Can,
    SearchInput,
    SortHeader,
    ListPagination,
    HlmBadgeImports,
    HlmButtonImports,
    HlmEmptyImports,
    HlmNativeSelectImports,
    HlmSkeletonImports,
    HlmTableImports,
  ],
  providers: [provideIcons({ lucideArrowLeftRight, lucideArrowRight, lucidePlus })],
  templateUrl: './stock-transfers.html',
  styleUrl: './stock-transfers.css',
})
export class StockTransfers {
  protected readonly list = injectListQuery({
    sortColumns: STOCK_TRANSFER_SORT_COLUMNS,
    defaultSort: 'createdAt',
    defaultOrder: 'desc',
    filters: {
      status: STOCK_TRANSFER_STATUSES,
      warehouseId: isUuid,
      productBrandId: isUuid,
    },
  });
  protected readonly transfers = inject(StockTransfersApiService).list(() =>
    this.list.params(),
  );
  protected readonly warehouses = inject(WarehousesApiService).all();

  protected readonly statuses = STOCK_TRANSFER_STATUSES;
  protected readonly statusLabels = TRANSFER_STATUS_LABELS;
  protected readonly statusBadges = TRANSFER_STATUS_BADGES;
  protected readonly transferNumber = formatTransferNumber;
  protected readonly skeletonRows = [1, 2, 3, 4, 5];
}
