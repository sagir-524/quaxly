import * as z from 'zod/mini';
import {
  blankToNull,
  isoDateTimeSchema,
  listQueryShape,
  named,
  namedRefSchema,
  paginatedSchema,
} from '../common/common.schemas';
import { nonNegativeQuantitySchema, stockItemSchema } from './stock-quantity.schemas';

// Stock levels: how much of each product-brand item is on hand in each warehouse.
// The level is the running total of the movement ledger.

export const STOCK_AVAILABILITIES = ['in', 'low', 'out'] as const;
export type StockAvailability = (typeof STOCK_AVAILABILITIES)[number];

export const stockLevelSchema = named(
  z.object({
    id: z.uuid(),
    warehouse: namedRefSchema,
    productBrand: stockItemSchema,
    /** On hand, never negative. */
    quantity: z.string(),
    /** Held for approved transfers that haven't been received yet. */
    reserved: z.string(),
    /** On hand minus reserved: what can still be adjusted out or transferred. */
    available: z.string(),
    /** At or below this (available) the item counts as low on stock; null when not set. */
    reorderLevel: z.nullable(z.string()),
    /** Nothing available, or available at or below the reorder level. */
    availability: z.enum(STOCK_AVAILABILITIES),
    updatedAt: isoDateTimeSchema,
  }),
  'StockLevel',
);
export type StockLevel = z.infer<typeof stockLevelSchema>;

export const STOCK_SORT_COLUMNS = [
  'productName',
  'brandName',
  'warehouseName',
  'quantity',
  'available',
  'updatedAt',
] as const;
export type StockSortColumn = (typeof STOCK_SORT_COLUMNS)[number];

/** GET /api/stock */
export const listStockQuerySchema = named(
  z.object({
    ...listQueryShape(STOCK_SORT_COLUMNS, 'productName'),
    warehouseId: z.optional(z.uuid()),
    productId: z.optional(z.uuid()),
    productBrandId: z.optional(z.uuid()),
    brandId: z.optional(z.uuid()),
    availability: z.optional(z.enum(STOCK_AVAILABILITIES)),
  }),
  'ListStockQuery',
);
export type ListStockQuery = z.input<typeof listStockQuerySchema>;

export const stockListSchema = paginatedSchema(stockLevelSchema, 'StockList');
export type StockList = z.infer<typeof stockListSchema>;

/** PUT /api/stock/reorder-level */
export const setReorderLevelRequestSchema = named(
  z.object({
    warehouseId: z.uuid('Pick a warehouse.'),
    productBrandId: z.uuid('Pick a product item.'),
    /** Blank or null clears it. */
    reorderLevel: blankToNull(nonNegativeQuantitySchema),
  }),
  'SetReorderLevelRequest',
);
export type SetReorderLevelRequest = z.input<typeof setReorderLevelRequestSchema>;
export type SetReorderLevel = z.output<typeof setReorderLevelRequestSchema>;
