import { DatePipe, DecimalPipe } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import type { Observable } from 'rxjs';
import { Router, RouterLink } from '@angular/router';
import { NgIcon, provideIcons } from '@ng-icons/core';
import {
  lucideArchiveRestore,
  lucideArchiveX,
  lucideArrowLeft,
  lucideArrowLeftRight,
  lucideBellRing,
  lucideBox,
  lucideBoxes,
  lucideHistory,
  lucideSlidersHorizontal,
  lucideEllipsis,
  lucidePencil,
  lucidePlus,
  lucideTag,
  lucideTrash2,
  lucideTruck,
} from '@ng-icons/lucide';
import type {
  Product,
  ProductBrand,
  StockLevel,
  SupplierPrice,
} from '@quaxly/shared';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmBadgeImports } from '@spartan-ng/helm/badge';
import { HlmButtonImports } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmEmptyImports } from '@spartan-ng/helm/empty';
import { HlmNativeSelectImports } from '@spartan-ng/helm/native-select';
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { AuthService } from '../../../../core/services/auth.service';
import { httpStatus } from '../../../../core/utils/http-error';
import {
  ConfirmDialog,
  type ConfirmDialogContext,
} from '../../../../shared/components/confirm-dialog/confirm-dialog';
import { injectOpenDialog } from '../../../../shared/components/open-dialog';
import { PageHeader } from '../../../../shared/components/page-header/page-header';
import {
  ProductBrandFormDialog,
  type ProductBrandFormDialogContext,
} from '../dialogs/product-brand-form-dialog/product-brand-form-dialog';
import {
  ProductFormDialog,
  type ProductFormDialogContext,
} from '../dialogs/product-form-dialog/product-form-dialog';
import {
  SupplierPriceFormDialog,
  type SupplierPriceFormDialogContext,
} from '../dialogs/supplier-price-form-dialog/supplier-price-form-dialog';
import { ProductBrandsApiService } from '../product-brands-api.service';
import { ProductsApiService } from '../products-api.service';
import { SupplierPricesApiService } from '../supplier-prices-api.service';
import { injectStockActions } from '../../../inventory/stock/stock-actions';
import { StockApiService } from '../../../inventory/stock/stock-api.service';
import type { StockDialogContext } from '../../../inventory/stock/stock-pickers';

/**
 * One product: its details and categories, the brands we sell it under with our
 * sell price, its stock per warehouse, and, for the selected brand item, what each
 * supplier charges us.
 */
@Component({
  selector: 'app-product-detail',
  imports: [
    PageHeader,
    DatePipe,
    DecimalPipe,
    NgIcon,
    RouterLink,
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
      lucideArrowLeft,
      lucideArrowLeftRight,
      lucideBellRing,
      lucideBox,
      lucideBoxes,
      lucideHistory,
          lucideSlidersHorizontal,
      lucideEllipsis,
      lucidePencil,
      lucidePlus,
      lucideTag,
      lucideTrash2,
      lucideTruck,
    }),
  ],
  templateUrl: './product-detail.html',
  styleUrl: './product-detail.css',
})
export class ProductDetail {
  private readonly auth = inject(AuthService);
  private readonly productsApi = inject(ProductsApiService);
  private readonly itemsApi = inject(ProductBrandsApiService);
  private readonly pricesApi = inject(SupplierPricesApiService);
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly openDialog = injectOpenDialog();
  private readonly stockActions = injectStockActions();

  /** Route param `:id`. */
  readonly id = input.required<string>();

  protected readonly product = this.productsApi.get(() => this.id());
  protected readonly notFound = computed(
    () => httpStatus(this.product.error()) === 404,
  );
  protected readonly items = this.itemsApi.forProduct(() => this.id());

  protected readonly canManage = computed(() =>
    this.auth.can('products.manage'),
  );
  protected readonly canViewPrices = computed(() =>
    this.auth.can('supplier-prices.view'),
  );
  protected readonly canManagePrices = computed(() =>
    this.auth.can('supplier-prices.manage'),
  );

  /** The brand item whose supplier prices are shown: kept while it exists, else the first. */
  protected readonly selectedItemId = linkedSignal<
    readonly ProductBrand[],
    string | undefined
  >({
    source: () => this.items.value()?.items ?? [],
    computation: (items, previous) =>
      items.find((i) => i.id === previous?.value)?.id ?? items[0]?.id,
  });
  protected readonly selectedItem = computed(() =>
    this.items.value()?.items.find((i) => i.id === this.selectedItemId()),
  );
  protected readonly prices = this.pricesApi.forItem(() =>
    this.canViewPrices() ? this.selectedItemId() : undefined,
  );

  protected readonly canViewStock = computed(() => this.auth.can('stock.view'));
  protected readonly canRequestTransfer = computed(() =>
    this.auth.can('stock-transfers.request'),
  );
  protected readonly canManageStock = computed(() =>
    this.auth.can('stock.manage'),
  );
  /** Stock of every brand item of the product, per warehouse. */
  protected readonly stock = inject(StockApiService).forProduct(() =>
    this.canViewStock() ? this.id() : undefined,
  );
  /** Total on hand per brand item id, across warehouses. */
  protected readonly onHandByItem = computed(() => {
    const totals = new Map<string, number>();
    for (const level of this.stock.value()?.items ?? []) {
      const id = level.productBrand.id;
      totals.set(id, (totals.get(id) ?? 0) + Number(level.quantity));
    }
    return totals;
  });

  protected readonly skeletonRows = [1, 2, 3];

  constructor() {
    // Show the product's name in the browser tab once it's loaded.
    effect(() => {
      const name = this.product.value()?.name;
      if (name) this.title.setTitle(`${name} · Quaxly`);
    });
  }

  protected selectItem(id: string | null | undefined): void {
    if (id) this.selectedItemId.set(id);
  }

  // ── Product ──────────────────────────────────────────────────────────────

  protected editProduct(product: Product): void {
    this.openDialog<Product, ProductFormDialogContext>(
      ProductFormDialog,
      { product },
      { contentClass: 'sm:max-w-lg' },
    ).subscribe((saved) => {
      if (!saved) return;
      toast.success(`“${saved.name}” was updated.`);
      this.product.reload();
      // The unit shows in the items' labels.
      this.items.reload();
    });
  }

  protected toggleProductStatus(product: Product): void {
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
      action: () => this.productsApi.setStatus(product.id, !deactivating),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(
        deactivating
          ? `“${product.name}” was deactivated.`
          : `“${product.name}” was activated.`,
      );
      this.product.reload();
    });
  }

  protected deleteProduct(product: Product): void {
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: `Permanently delete “${product.name}”?`,
      description:
        'This deletes the product with all its brand items and supplier prices. It can’t be undone. To keep it on record, deactivate it instead.',
      confirmLabel: 'Delete permanently',
      destructive: true,
      action: () => this.productsApi.delete(product.id),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(`“${product.name}” was deleted.`);
      void this.router.navigate(['/catalogue/products']);
    });
  }

  // ── Brand items ──────────────────────────────────────────────────────────

  protected addItem(product: Product): void {
    const usedBrandIds = (this.items.value()?.items ?? []).map((i) => i.brand.id);
    this.openItemForm({ product, usedBrandIds });
  }

  protected editItem(product: Product, item: ProductBrand): void {
    this.openItemForm({ product, item, usedBrandIds: [] });
  }

  protected toggleItemStatus(item: ProductBrand): void {
    const deactivating = item.status === 'active';
    const label = this.itemLabel(item);
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: deactivating ? `Deactivate ${label}?` : `Activate ${label}?`,
      description: deactivating
        ? 'This brand of the product will be hidden from new orders. Its prices are kept, and you can activate it again at any time.'
        : 'This brand of the product will be available again for orders.',
      confirmLabel: deactivating ? 'Deactivate' : 'Activate',
      destructive: deactivating,
      action: () => this.itemsApi.setStatus(item.id, !deactivating),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(
        deactivating ? `${label} was deactivated.` : `${label} was activated.`,
      );
      this.items.reload();
    });
  }

  protected deleteItem(item: ProductBrand): void {
    const label = this.itemLabel(item);
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: `Remove ${label}?`,
      description:
        'This removes the brand from the product, with its sell price and all its supplier prices. It can’t be undone. To keep it on record, deactivate it instead.',
      confirmLabel: 'Remove permanently',
      destructive: true,
      action: () => this.itemsApi.delete(item.id),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(`${label} was removed.`);
      this.items.reload();
      this.product.reload();
    });
  }

  private openItemForm(context: ProductBrandFormDialogContext): void {
    this.openDialog<ProductBrand, ProductBrandFormDialogContext>(
      ProductBrandFormDialog,
      context,
      { contentClass: 'sm:max-w-md' },
    ).subscribe((saved) => {
      if (!saved) return;
      toast.success(
        context.item
          ? `${this.itemLabel(saved)} was updated.`
          : `${saved.brand.name} was added.`,
      );
      if (!context.item) this.selectedItemId.set(saved.id);
      this.items.reload();
      this.product.reload();
    });
  }

  protected itemLabel(item: ProductBrand): string {
    return `${item.brand.name} ${item.product.name}`;
  }

  // ── Stock ────────────────────────────────────────────────────────────────

  protected adjustStock(product: Product, level?: StockLevel): void {
    const items = (this.items.value()?.items ?? []).filter(
      (i) => i.status === 'active',
    );
    this.afterStockSave(
      this.stockActions.adjust(
        level
          ? stockContext(level)
          : // A single active brand: no need to pick it.
            items.length === 1
            ? { item: toStockItem(items[0]) }
            : { itemSearch: product.name },
      ),
    );
  }

  protected setReorderLevel(level: StockLevel): void {
    this.afterStockSave(this.stockActions.reorderLevel(level));
  }

  private afterStockSave(saved: Observable<boolean>): void {
    saved.subscribe((done) => {
      if (done) this.stock.reload();
    });
  }

  // ── Supplier prices ──────────────────────────────────────────────────────

  protected addPrice(item: ProductBrand): void {
    const usedSupplierIds = (this.prices.value()?.items ?? []).map(
      (p) => p.supplier.id,
    );
    this.openPriceForm({ item, usedSupplierIds });
  }

  protected editPrice(item: ProductBrand, price: SupplierPrice): void {
    this.openPriceForm({ item, price, usedSupplierIds: [] });
  }

  protected deletePrice(price: SupplierPrice): void {
    this.openDialog<boolean, ConfirmDialogContext>(ConfirmDialog, {
      title: `Remove ${price.supplier.name}’s price?`,
      description:
        'The supplier will no longer be listed for this item. You can add a price for them again later.',
      confirmLabel: 'Remove price',
      destructive: true,
      action: () => this.pricesApi.delete(price.id),
    }).subscribe((done) => {
      if (!done) return;
      toast.success(`${price.supplier.name}’s price was removed.`);
      this.prices.reload();
      this.items.reload();
    });
  }

  private openPriceForm(context: SupplierPriceFormDialogContext): void {
    this.openDialog<SupplierPrice, SupplierPriceFormDialogContext>(
      SupplierPriceFormDialog,
      context,
      { contentClass: 'sm:max-w-md' },
    ).subscribe((saved) => {
      if (!saved) return;
      toast.success(
        context.price
          ? `${saved.supplier.name}’s price was updated.`
          : `${saved.supplier.name}’s price was added.`,
      );
      this.prices.reload();
      this.items.reload();
    });
  }
}

const stockContext = (level: StockLevel): StockDialogContext => ({
  warehouseId: level.warehouse.id,
  item: level.productBrand,
});

const toStockItem = (item: ProductBrand) => ({
  id: item.id,
  productId: item.product.id,
  productName: item.product.name,
  brandId: item.brand.id,
  brandName: item.brand.name,
  sku: item.sku,
  unit: item.product.unit,
});
