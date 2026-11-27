import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArchiveRestore,
  lucideArchiveX,
  lucideEllipsis,
  lucidePencil,
  lucidePlus,
  lucideTrash2,
  lucideWarehouse,
} from '@ng-icons/lucide';
import { type Warehouse, WAREHOUSE_SORT_COLUMNS } from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { AuthService } from '../../../core/services/auth.service';
import {
  ConfirmDialog,
  type ConfirmDialogContext,
} from '../../../shared/components/confirm-dialog/confirm-dialog';
import { injectOpenDialog } from '../../../shared/components/open-dialog';
import { Can } from '../../../shared/directives/can.directive';
import { ListPagination } from '../../../shared/list/list-pagination/list-pagination';
import { injectListQuery } from '../../../shared/list/list-query';
import { SearchInput } from '../../../shared/list/search-input/search-input';
import { SortHeader } from '../../../shared/list/sort-header/sort-header';
import {
  WarehouseFormDialog,
  type WarehouseFormDialogContext,
} from './dialogs/warehouse-form-dialog/warehouse-form-dialog';
import { WarehousesApiService } from './warehouses-api.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';

/** Warehouses: search, filter by status, sort; create, edit, (de)activate and delete. */
@Component({
  selector: 'app-warehouses',
  imports: [
    PageHeader,
    DatePipe,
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
      lucideArchiveRestore,
      lucideArchiveX,
      lucideEllipsis,
      lucidePencil,
      lucidePlus,
      lucideTrash2,
      lucideWarehouse,
    }),
  ],
  templateUrl: './warehouses.html',
  styleUrl: './warehouses.css',
})
export class Warehouses {
  private readonly auth = inject(AuthService);
  private readonly api = inject(WarehousesApiService);
  private readonly openDialog = injectOpenDialog();

  protected readonly list = injectListQuery({
    sortColumns: WAREHOUSE_SORT_COLUMNS,
    defaultSort: 'name',
    filters: { status: ['active', 'deactivated'] },
  });
  protected readonly warehouses = this.api.list(() => this.list.params());

  protected readonly canManage = computed(() =>
    this.auth.can('warehouses.manage'),
  );
  protected readonly skeletonRows = [1, 2, 3, 4];

  protected create(): void {
    this.openForm({});
  }

  protected edit(warehouse: Warehouse): void {
    this.openForm({ warehouse });
  }

  protected toggleStatus(warehouse: Warehouse): void {
    const deactivating = warehouse.status === 'active';
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: deactivating
        ? `Deactivate “${warehouse.name}”?`
        : `Activate “${warehouse.name}”?`,
      description: deactivating
        ? 'The warehouse will be marked as deactivated and hidden from new selections. Nothing is deleted, and you can activate it again at any time.'
        : 'The warehouse will be available again everywhere.',
      confirmLabel: deactivating ? 'Deactivate warehouse' : 'Activate warehouse',
      destructive: deactivating,
      action: () => this.api.setStatus(warehouse.id, !deactivating),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(
        deactivating
          ? `“${warehouse.name}” was deactivated.`
          : `“${warehouse.name}” was activated.`,
      );
      this.warehouses.reload();
    });
  }

  protected delete(warehouse: Warehouse): void {
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: `Permanently delete “${warehouse.name}”?`,
      description:
        'This deletes the warehouse and its address for good. It can’t be undone. To keep it on record, deactivate it instead.',
      confirmLabel: 'Delete permanently',
      destructive: true,
      action: () => this.api.delete(warehouse.id),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(`“${warehouse.name}” was deleted.`);
      this.warehouses.reload();
    });
  }

  private openForm(context: WarehouseFormDialogContext): void {
    this.openDialog<Warehouse, WarehouseFormDialogContext>(
      WarehouseFormDialog,
      context,
      { contentClass: 'sm:max-w-xl' },
    ).subscribe((saved) => {
      if (!saved) return;
      toast.success(
        context.warehouse
          ? `“${saved.name}” was updated.`
          : `“${saved.name}” was created.`,
      );
      this.warehouses.reload();
    });
  }
}
