import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArchiveRestore,
  lucideArchiveX,
  lucideBox,
  lucideEllipsis,
  lucidePencil,
  lucidePlus,
  lucideTrash2,
} from '@ng-icons/lucide';
import { type Product, PRODUCT_SORT_COLUMNS } from '@quaxly/shared';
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
import { PageHeader } from '../../../shared/components/page-header/page-header';
import { Can } from '../../../shared/directives/can.directive';
import { ListPagination } from '../../../shared/list/list-pagination/list-pagination';
import { injectListQuery } from '../../../shared/list/list-query';
import { SearchInput } from '../../../shared/list/search-input/search-input';
import { SortHeader } from '../../../shared/list/sort-header/sort-header';
import { BrandsApiService } from '../../inventory/brands/brands-api.service';
import { CategoriesApiService } from '../categories/categories-api.service';
import { categoryTree } from '../categories/category-tree';
import { isUuid } from '../uuid';
import {
  ProductFormDialog,
  type ProductFormDialogContext,
} from './dialogs/product-form-dialog/product-form-dialog';
import { ProductsApiService } from './products-api.service';

/**
 * Products: search, filter by status, category and brand, sort; create, edit,
 * (de)activate and delete. A product's brand items and prices are on its page.
 */
@Component({
  selector: 'app-products',
  imports: [
    PageHeader,
    DatePipe,
    NgIcon,
    RouterLink,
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
      lucideBox,
      lucideEllipsis,
      lucidePencil,
      lucidePlus,
      lucideTrash2,
    }),
  ],
  templateUrl: './products.html',
  styleUrl: './products.css',
})
export class Products {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ProductsApiService);
  private readonly router = inject(Router);
  private readonly openDialog = injectOpenDialog();

  protected readonly list = injectListQuery({
    sortColumns: PRODUCT_SORT_COLUMNS,
    defaultSort: 'name',
    filters: {
      status: ['active', 'deactivated'],
      categoryId: isUuid,
      brandId: isUuid,
    },
  });
  protected readonly products = this.api.list(() => this.list.params());

  private readonly categories = inject(CategoriesApiService).all();
  protected readonly categoryOptions = computed(() =>
    categoryTree(this.categories.value()?.items ?? []),
  );
  /** Brands need `brands.view`, which `products.manage` implies but `products.view` doesn't. */
  protected readonly canFilterByBrand = computed(() =>
    this.auth.can('brands.view'),
  );
  private readonly brands = inject(BrandsApiService).all(() =>
    this.canFilterByBrand(),
  );
  protected readonly brandOptions = computed(
    () => this.brands.value()?.items ?? [],
  );

  protected readonly canManage = computed(() =>
    this.auth.can('products.manage'),
  );
  protected readonly skeletonRows = [1, 2, 3, 4];

  protected indent(depth: number): string {
    return '  '.repeat(depth);
  }

  protected create(): void {
    this.openDialog<Product, ProductFormDialogContext>(
      ProductFormDialog,
      {},
      { contentClass: 'sm:max-w-lg' },
    ).subscribe((saved) => {
      if (!saved) return;
      toast.success(`“${saved.name}” was created. Now add its brands.`);
      void this.router.navigate(['/catalogue/products', saved.id]);
    });
  }

  protected edit(product: Product): void {
    this.openDialog<Product, ProductFormDialogContext>(
      ProductFormDialog,
      { product },
      { contentClass: 'sm:max-w-lg' },
    ).subscribe((saved) => {
      if (!saved) return;
      toast.success(`“${saved.name}” was updated.`);
      this.products.reload();
    });
  }

  protected toggleStatus(product: Product): void {
    const deactivating = product.status === 'active';
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: deactivating
        ? `Deactivate “${product.name}”?`
        : `Activate “${product.name}”?`,
      description: deactivating
        ? 'The product will be hidden from new selections. Nothing is deleted, and you can activate it again at any time.'
        : 'The product will be available again everywhere.',
      confirmLabel: deactivating ? 'Deactivate product' : 'Activate product',
      destructive: deactivating,
      action: () => this.api.setStatus(product.id, !deactivating),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(
        deactivating
          ? `“${product.name}” was deactivated.`
          : `“${product.name}” was activated.`,
      );
      this.products.reload();
    });
  }

  protected delete(product: Product): void {
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: `Permanently delete “${product.name}”?`,
      description:
        'This deletes the product with all its brand items and supplier prices. It can’t be undone. To keep it on record, deactivate it instead.',
      confirmLabel: 'Delete permanently',
      destructive: true,
      action: () => this.api.delete(product.id),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(`“${product.name}” was deleted.`);
      this.products.reload();
    });
  }
}
