import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArchiveRestore,
  lucideArchiveX,
  lucideEllipsis,
  lucideFolderTree,
  lucidePencil,
  lucidePlus,
  lucideTrash2,
} from '@ng-icons/lucide';
import { type Category, CATEGORY_SORT_COLUMNS } from '@quaxly/shared';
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
import { isUuid } from '../uuid';
import { CategoriesApiService } from './categories-api.service';
import { categoryTree } from './category-tree';
import {
  CategoryFormDialog,
  type CategoryFormDialogContext,
} from './dialogs/category-form-dialog/category-form-dialog';

/**
 * Categories: search, filter by status and parent, sort; create, edit,
 * (de)activate and delete. Following a subcategory count shows those children.
 */
@Component({
  selector: 'app-categories',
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
      lucideFolderTree,
      lucidePencil,
      lucidePlus,
      lucideTrash2,
    }),
  ],
  templateUrl: './categories.html',
  styleUrl: './categories.css',
})
export class Categories {
  private readonly auth = inject(AuthService);
  private readonly api = inject(CategoriesApiService);
  private readonly openDialog = injectOpenDialog();

  protected readonly list = injectListQuery({
    sortColumns: CATEGORY_SORT_COLUMNS,
    defaultSort: 'name',
    filters: {
      status: ['active', 'deactivated'],
      parentId: (v) => v === 'root' || isUuid(v),
    },
  });
  protected readonly categories = this.api.list(() => this.list.params());
  /** Every category, for the parent filter (in tree order). */
  private readonly allCategories = this.api.all();
  protected readonly parentOptions = computed(() =>
    categoryTree(this.allCategories.value()?.items ?? []),
  );

  protected readonly canManage = computed(() =>
    this.auth.can('products.manage'),
  );
  protected readonly skeletonRows = [1, 2, 3, 4];

  protected indent(depth: number): string {
    return '  '.repeat(depth);
  }

  protected showChildren(category: Category): void {
    this.list.setFilter('parentId', category.id);
  }

  protected create(): void {
    const parentId = this.list.filters().parentId;
    this.openForm({ parentId: parentId && parentId !== 'root' ? parentId : null });
  }

  protected edit(category: Category): void {
    this.openForm({ category });
  }

  protected toggleStatus(category: Category): void {
    const deactivating = category.status === 'active';
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: deactivating
        ? `Deactivate “${category.name}”?`
        : `Activate “${category.name}”?`,
      description: deactivating
        ? 'The category will be hidden from new selections. Its products and subcategories stay as they are, and you can activate it again at any time.'
        : 'The category will be available again everywhere.',
      confirmLabel: deactivating ? 'Deactivate category' : 'Activate category',
      destructive: deactivating,
      action: () => this.api.setStatus(category.id, !deactivating),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(
        deactivating
          ? `“${category.name}” was deactivated.`
          : `“${category.name}” was activated.`,
      );
      this.reload();
    });
  }

  protected delete(category: Category): void {
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: `Permanently delete “${category.name}”?`,
      description:
        'This deletes the category for good and removes it from its products (the products are kept). It can’t be undone. A category with subcategories can’t be deleted.',
      confirmLabel: 'Delete permanently',
      destructive: true,
      action: () => this.api.delete(category.id),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(`“${category.name}” was deleted.`);
      this.reload();
    });
  }

  private openForm(context: CategoryFormDialogContext): void {
    this.openDialog<Category, CategoryFormDialogContext>(
      CategoryFormDialog,
      context,
      { contentClass: 'sm:max-w-lg' },
    ).subscribe((saved) => {
      if (!saved) return;
      toast.success(
        context.category
          ? `“${saved.name}” was updated.`
          : `“${saved.name}” was created.`,
      );
      this.reload();
    });
  }

  private reload(): void {
    this.categories.reload();
    this.allCategories.reload();
  }
}
