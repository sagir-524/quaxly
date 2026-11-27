import { relations, sql } from 'drizzle-orm';
import { check, index, pgTable, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';
import { quantity } from './_stock-columns';
import { productBrands } from './products';
import { warehouses } from './warehouses';

/**
 * How much of a product-brand item is on hand in a warehouse: the running total of
 * `stockMovements`, kept in step by the stock ledger in the same transaction.
 * Restrict: items and warehouses with stock can only be deactivated, not deleted.
 */
export const stockLevels = pgTable(
  'stock_levels',
  {
    id: id(),
    warehouseId: uuid()
      .notNull()
      .references(() => warehouses.id, { onDelete: 'restrict' }),
    productBrandId: uuid()
      .notNull()
      .references(() => productBrands.id, { onDelete: 'restrict' }),
    quantity: quantity().notNull().default('0'),
    /**
     * Held at this (source) warehouse for approved transfers not yet received. It is
     * part of `quantity`; what can still be moved is `quantity - reserved`.
     */
    reserved: quantity().notNull().default('0'),
    /** At or below this (available) the item counts as low on stock; null when not set. */
    reorderLevel: quantity(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('stock_levels_warehouse_item_unique').on(
      t.warehouseId,
      t.productBrandId,
    ),
    index('stock_levels_product_brand_id_idx').on(t.productBrandId),
    // Stock can't go negative: a move that would is rejected (see StockLedgerService).
    check('stock_levels_quantity_non_negative', sql`${t.quantity} >= 0`),
    // Reserved stock can't be taken out by other moves.
    check(
      'stock_levels_reserved_valid',
      sql`${t.reserved} >= 0 and ${t.reserved} <= ${t.quantity}`,
    ),
    check(
      'stock_levels_reorder_level_non_negative',
      sql`${t.reorderLevel} >= 0`,
    ),
  ],
);

export const stockLevelsRelations = relations(stockLevels, ({ one }) => ({
  warehouse: one(warehouses, {
    fields: [stockLevels.warehouseId],
    references: [warehouses.id],
  }),
  productBrand: one(productBrands, {
    fields: [stockLevels.productBrandId],
    references: [productBrands.id],
  }),
}));

export type StockLevelRow = typeof stockLevels.$inferSelect;
