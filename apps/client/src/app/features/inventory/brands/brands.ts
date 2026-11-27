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
  lucideTag,
} from '@ng-icons/lucide';
import { type Brand, BRAND_SORT_COLUMNS } from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmAvatarImports } from '@spartan-ng/helm/avatar';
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
  BrandFormDialog,
  type BrandFormDialogContext,
} from './dialogs/brand-form-dialog/brand-form-dialog';
import { BrandsApiService } from './brands-api.service';
import { PageHeader } from '../../../shared/components/page-header/page-header';

/** Brands: search, filter by status, sort; create, edit, (de)activate and delete. */
@Component({
  selector: 'app-brands',
  imports: [
    PageHeader,
    DatePipe,
    NgIcon,
    Can,
    SearchInput,
    SortHeader,
    ListPagination,
    HlmAvatarImports,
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
      lucideTag,
    }),
  ],
  templateUrl: './brands.html',
  styleUrl: './brands.css',
})
export class Brands {
  private readonly auth = inject(AuthService);
  private readonly api = inject(BrandsApiService);
  private readonly openDialog = injectOpenDialog();

  protected readonly list = injectListQuery({
    sortColumns: BRAND_SORT_COLUMNS,
    defaultSort: 'name',
    filters: { status: ['active', 'deactivated'] },
  });
  protected readonly brands = this.api.list(() => this.list.params());

  protected readonly canManage = computed(() =>
    this.auth.can('brands.manage'),
  );
  protected readonly skeletonRows = [1, 2, 3, 4];

  /** "example.com" for "https://www.example.com/about". */
  protected host(url: string): string {
    try {
      return new URL(url).host.replace(/^www\./, '');
    } catch {
      return url;
    }
  }

  protected create(): void {
    this.openForm({});
  }

  protected edit(brand: Brand): void {
    this.openForm({ brand });
  }

  protected toggleStatus(brand: Brand): void {
    const deactivating = brand.status === 'active';
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: deactivating
        ? `Deactivate “${brand.name}”?`
        : `Activate “${brand.name}”?`,
      description: deactivating
        ? 'The brand will be marked as deactivated and hidden from new selections. Nothing is deleted, and you can activate it again at any time.'
        : 'The brand will be available again everywhere.',
      confirmLabel: deactivating ? 'Deactivate brand' : 'Activate brand',
      destructive: deactivating,
      action: () => this.api.setStatus(brand.id, !deactivating),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(
        deactivating
          ? `“${brand.name}” was deactivated.`
          : `“${brand.name}” was activated.`,
      );
      this.brands.reload();
    });
  }

  protected delete(brand: Brand): void {
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: `Permanently delete “${brand.name}”?`,
      description:
        'This deletes the brand for good. It can’t be undone. To keep it on record, deactivate it instead.',
      confirmLabel: 'Delete permanently',
      destructive: true,
      action: () => this.api.delete(brand.id),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(`“${brand.name}” was deleted.`);
      this.brands.reload();
    });
  }

  private openForm(context: BrandFormDialogContext): void {
    this.openDialog<Brand, BrandFormDialogContext>(
      BrandFormDialog,
      context,
      { contentClass: 'sm:max-w-lg' },
    ).subscribe((saved) => {
      if (!saved) return;
      toast.success(
        context.brand
          ? `“${saved.name}” was updated.`
          : `“${saved.name}” was created.`,
      );
      this.brands.reload();
    });
  }
}
