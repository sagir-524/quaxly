import { relations, sql } from 'drizzle-orm';
import { check, index, pgTable, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { id } from './_columns';
import { quantity } from './_stock-columns';
import { productBrands } from './products';
import { stockTransfers } from './stock-transfers';

/** One brand item (and how much of it) on a transfer request. */
export const stockTransferItems = pgTable(
  'stock_transfer_items',
  {
    id: id(),
    transferId: uuid()
      .notNull()
      .references(() => stockTransfers.id, { onDelete: 'cascade' }),
    productBrandId: uuid()
      .notNull()
      .references(() => productBrands.id, { onDelete: 'restrict' }),
    quantity: quantity().notNull(),
  },
  (t) => [
    uniqueIndex('stock_transfer_items_transfer_item_unique').on(
      t.transferId,
      t.productBrandId,
    ),
    index('stock_transfer_items_product_brand_id_idx').on(t.productBrandId),
    check('stock_transfer_items_quantity_positive', sql`${t.quantity} > 0`),
  ],
);

export const stockTransferItemsRelations = relations(stockTransferItems, ({ one }) => ({
  transfer: one(stockTransfers, {
    fields: [stockTransferItems.transferId],
    references: [stockTransfers.id],
  }),
  productBrand: one(productBrands, {
    fields: [stockTransferItems.productBrandId],
    references: [productBrands.id],
  }),
}));

export type StockTransferItemRow = typeof stockTransferItems.$inferSelect;
