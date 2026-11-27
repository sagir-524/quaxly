import {
  STOCK_ADJUSTMENT_REASONS,
  STOCK_MOVEMENT_TYPES,
  type StockAdjustmentReason,
  type StockMovementType,
} from '@quaxly/shared';
import { relations, sql } from 'drizzle-orm';
import { check, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { id } from './_columns';
import { quantity, sqlList } from './_stock-columns';
import { productBrands } from './products';
import { stockTransfers } from './stock-transfers';
import { users } from './users';
import { warehouses } from './warehouses';

/**
 * The stock ledger: one row per change to a stock level. Append only: rows are never
 * updated or deleted; mistakes are corrected with an adjustment.
 */
export const stockMovements = pgTable(
  'stock_movements',
  {
    id: id(),
    warehouseId: uuid()
      .notNull()
      .references(() => warehouses.id, { onDelete: 'restrict' }),
    productBrandId: uuid()
      .notNull()
      .references(() => productBrands.id, { onDelete: 'restrict' }),
    type: text().$type<StockMovementType>().notNull(),
    /** Signed change: positive in, negative out. */
    quantity: quantity().notNull(),
    /** On hand in this warehouse right after the movement. */
    balanceAfter: quantity().notNull(),
    /** Why stock was adjusted; set only on adjustments. */
    reason: text().$type<StockAdjustmentReason>(),
    /** The transfer request a transfer leg belongs to (both legs share it). */
    transferId: uuid().references(() => stockTransfers.id, {
      onDelete: 'restrict',
    }),
    note: text(),
    createdById: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('stock_movements_item_warehouse_created_idx').on(
      t.productBrandId,
      t.warehouseId,
      t.createdAt,
    ),
    index('stock_movements_warehouse_created_idx').on(
      t.warehouseId,
      t.createdAt,
    ),
    index('stock_movements_transfer_id_idx').on(t.transferId),
    index('stock_movements_created_by_idx').on(t.createdById),
    check(
      'stock_movements_type_valid',
      sql`${t.type} in (${sqlList(STOCK_MOVEMENT_TYPES)})`,
    ),
    check(
      'stock_movements_reason_valid',
      sql`${t.reason} in (${sqlList(STOCK_ADJUSTMENT_REASONS)})`,
    ),
    check('stock_movements_quantity_non_zero', sql`${t.quantity} <> 0`),
    check('stock_movements_balance_non_negative', sql`${t.balanceAfter} >= 0`),
    // Adjustments (and only adjustments) have a reason.
    check(
      'stock_movements_reason_consistent',
      sql`(${t.type} = 'adjustment') = (${t.reason} is not null)`,
    ),
    // Transfers (and only transfers) have a transfer id.
    check(
      'stock_movements_transfer_consistent',
      sql`(${t.type} in ('transfer_out', 'transfer_in')) = (${t.transferId} is not null)`,
    ),
    // Direction matches the type.
    check(
      'stock_movements_direction',
      sql`case ${t.type}
        when 'transfer_in' then ${t.quantity} > 0
        when 'transfer_out' then ${t.quantity} < 0
        else true end`,
    ),
  ],
);

export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  warehouse: one(warehouses, {
    fields: [stockMovements.warehouseId],
    references: [warehouses.id],
  }),
  productBrand: one(productBrands, {
    fields: [stockMovements.productBrandId],
    references: [productBrands.id],
  }),
  transfer: one(stockTransfers, {
    fields: [stockMovements.transferId],
    references: [stockTransfers.id],
  }),
  createdBy: one(users, {
    fields: [stockMovements.createdById],
    references: [users.id],
  }),
}));

export type StockMovementRow = typeof stockMovements.$inferSelect;
