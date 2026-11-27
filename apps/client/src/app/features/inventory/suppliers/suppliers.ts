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
  lucideTruck,
} from '@ng-icons/lucide';
import { type Supplier, SUPPLIER_SORT_COLUMNS } from '@quaxly/shared';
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
  SupplierFormDialog,
  type SupplierFormDialogContext,
} from './dialogs/supplier-form-dialog/supplier-form-dialog';
import { SuppliersApiService } from './suppliers-api.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';

/** Suppliers: search, filter by status, sort; create, edit, (de)activate and delete. */
@Component({
  selector: 'app-suppliers',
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
      lucideTruck,
    }),
  ],
  templateUrl: './suppliers.html',
  styleUrl: './suppliers.css',
})
export class Suppliers {
  private readonly auth = inject(AuthService);
  private readonly api = inject(SuppliersApiService);
  private readonly openDialog = injectOpenDialog();

  protected readonly list = injectListQuery({
    sortColumns: SUPPLIER_SORT_COLUMNS,
    defaultSort: 'name',
    filters: { status: ['active', 'deactivated'] },
  });
  protected readonly suppliers = this.api.list(() => this.list.params());

  protected readonly canManage = computed(() =>
    this.auth.can('suppliers.manage'),
  );
  protected readonly skeletonRows = [1, 2, 3, 4];

  protected create(): void {
    this.openForm({});
  }

  protected edit(supplier: Supplier): void {
    this.openForm({ supplier });
  }

  protected toggleStatus(supplier: Supplier): void {
    const deactivating = supplier.status === 'active';
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: deactivating
        ? `Deactivate “${supplier.name}”?`
        : `Activate “${supplier.name}”?`,
      description: deactivating
        ? 'The supplier will be marked as deactivated and hidden from new selections. Nothing is deleted, and you can activate it again at any time.'
        : 'The supplier will be available again everywhere.',
      confirmLabel: deactivating ? 'Deactivate supplier' : 'Activate supplier',
      destructive: deactivating,
      action: () => this.api.setStatus(supplier.id, !deactivating),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(
        deactivating
          ? `“${supplier.name}” was deactivated.`
          : `“${supplier.name}” was activated.`,
      );
      this.suppliers.reload();
    });
  }

  protected delete(supplier: Supplier): void {
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: `Permanently delete “${supplier.name}”?`,
      description:
        'This deletes the supplier and its address (if any) for good. It can’t be undone. To keep it on record, deactivate it instead.',
      confirmLabel: 'Delete permanently',
      destructive: true,
      action: () => this.api.delete(supplier.id),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(`“${supplier.name}” was deleted.`);
      this.suppliers.reload();
    });
  }

  private openForm(context: SupplierFormDialogContext): void {
    this.openDialog<Supplier, SupplierFormDialogContext>(
      SupplierFormDialog,
      context,
      { contentClass: 'sm:max-w-xl' },
    ).subscribe((saved) => {
      if (!saved) return;
      toast.success(
        context.supplier
          ? `“${saved.name}” was updated.`
          : `“${saved.name}” was created.`,
      );
      this.suppliers.reload();
    });
  }
}
