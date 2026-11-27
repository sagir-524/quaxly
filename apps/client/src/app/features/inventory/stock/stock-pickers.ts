import { computed, inject, linkedSignal, type Signal, signal } from '@angular/core';
import type { ProductBrand, StockItem } from '@quaxly/shared';
import { ProductBrandsApiService } from '../../catalogue/products/product-brands-api.service';
import { WarehousesApiService } from '../warehouses/warehouses-api.service';
import { StockApiService } from './stock-api.service';

/** What the stock dialogs can be opened with: given values are fixed (shown, not picked). */
export interface StockDialogContext {
  readonly warehouseId?: string;
  readonly item?: StockItem;
  /** Starting search of the item picker (when the item isn't fixed). */
  readonly itemSearch?: string;
}

/** "Brand Product" for a stock item or a product-brand item. */
export function itemName(item: StockItem | ProductBrand): string {
  return 'productName' in item
    ? `${item.brandName} ${item.productName}`
    : `${item.brand.name} ${item.product.name}`;
}

/** How much of an item a warehouse holds, as numbers for previews. */
export interface StockAmounts {
  readonly onHand: number;
  /** Held for approved transfers. */
  readonly reserved: number;
  /** On hand minus reserved: what can still be taken out. */
  readonly available: number;
}

/**
 * Options and lookups shared by the stock dialogs: active warehouses, a searchable
 * list of active items (unless the item is fixed), and the stock of the picked item
 * in a warehouse. Call in an injection context.
 */
export function injectStockPickers(
  ctx: StockDialogContext,
  selectedItemId: Signal<string>,
) {
  const warehouses = inject(WarehousesApiService).all();
  const warehouseOptions = computed(() =>
    (warehouses.value()?.items ?? []).filter((w) => w.status === 'active'),
  );
  const warehouseName = (id: string) =>
    warehouses.value()?.items.find((w) => w.id === id)?.name ?? '';

  const itemSearch = signal(ctx.itemSearch ?? '');
  const items = inject(ProductBrandsApiService).search(
    itemSearch,
    () => !ctx.item,
  );
  const itemOptions = computed(() => items.value()?.items ?? []);

  /** The picked item, kept while a new search no longer lists it. */
  const pickedItem = linkedSignal<
    { options: readonly ProductBrand[]; id: string },
    ProductBrand | undefined
  >({
    source: () => ({ options: itemOptions(), id: selectedItemId() }),
    computation: ({ options, id }, prev) =>
      options.find((i) => i.id === id) ??
      (prev?.value?.id === id ? prev.value : undefined),
  });

  const unit = computed(() => ctx.item?.unit ?? pickedItem()?.product.unit ?? '');

  const stock = inject(StockApiService);
  /**
   * Stock of the picked item in `warehouseId()` (zeros when none recorded), or null
   * until both are picked and the level has loaded.
   */
  const stockIn = (warehouseId: Signal<string>) => {
    const level = stock.level(() => {
      const w = warehouseId();
      const i = selectedItemId();
      return w && i ? { warehouseId: w, productBrandId: i } : undefined;
    });
    return computed<StockAmounts | null>(() => {
      if (!warehouseId() || !selectedItemId() || !level.hasValue()) return null;
      const row = level.value()?.items[0];
      return {
        onHand: Number(row?.quantity ?? 0),
        reserved: Number(row?.reserved ?? 0),
        available: Number(row?.available ?? 0),
      };
    });
  };

  return {
    warehouses,
    warehouseOptions,
    warehouseName,
    itemSearch,
    items,
    itemOptions,
    pickedItem,
    unit,
    stockIn,
  };
}

/** The number a quantity field holds, or null while it isn't a valid amount. */
export function quantityValue(text: string): number | null {
  const n = Number(text.trim());
  return text.trim() && Number.isFinite(n) && n > 0 ? n : null;
}

/** Rounds away float noise for display ("4.1 + 0.2" → 4.3). */
export const roundQuantity = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Label of the item (`productBrandId`) or product (`productId`) a stock list is
 * narrowed to by a link, named after the list's first row when it matches.
 */
export function filterLabel(
  filters: { productBrandId?: string; productId?: string },
  first: StockItem | undefined,
): string | null {
  if (filters.productBrandId) {
    return first?.id === filters.productBrandId ? itemName(first) : 'One product item';
  }
  if (filters.productId) {
    return first?.productId === filters.productId ? first.productName : 'One product';
  }
  return null;
}
