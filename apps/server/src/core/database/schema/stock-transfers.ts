import { STOCK_TRANSFER_STATUSES, type StockTransferStatus } from '@quaxly/shared';
import { relations, sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';
import { sqlList } from './_stock-columns';
import { stockTransferEvents } from './stock-transfer-events';
import { stockTransferItems } from './stock-transfer-items';
import { users } from './users';
import { warehouses } from './warehouses';

/**
 * A request to move stock from one warehouse to another. Its items are in
 * `stockTransferItems` and every status change in `stockTransferEvents`.
 * Approving reserves the items at the source; receiving posts the ledger movements.
 */
export const stockTransfers = pgTable(
  'stock_transfers',
  {
    id: id(),
    /** Human-friendly number, shown as "TR-00042" (not the primary key). */
    number: integer().generatedAlwaysAsIdentity(),
    fromWarehouseId: uuid()
      .notNull()
      .references(() => warehouses.id, { onDelete: 'restrict' }),
    toWarehouseId: uuid()
      .notNull()
      .references(() => warehouses.id, { onDelete: 'restrict' }),
    status: text().$type<StockTransferStatus>().notNull().default('pending'),
    note: text(),
    /** Set by the approver. */
    estimatedDeliveryAt: timestamp({ withTimezone: true }),
    requestedById: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('stock_transfers_number_unique').on(t.number),
    index('stock_transfers_status_created_idx').on(t.status, t.createdAt),
    index('stock_transfers_from_warehouse_idx').on(t.fromWarehouseId),
    index('stock_transfers_to_warehouse_idx').on(t.toWarehouseId),
    index('stock_transfers_requested_by_idx').on(t.requestedById),
    check(
      'stock_transfers_status_valid',
      sql`${t.status} in (${sqlList(STOCK_TRANSFER_STATUSES)})`,
    ),
    check(
      'stock_transfers_warehouses_differ',
      sql`${t.fromWarehouseId} <> ${t.toWarehouseId}`,
    ),
  ],
);

export const stockTransfersRelations = relations(stockTransfers, ({ one, many }) => ({
  fromWarehouse: one(warehouses, {
    fields: [stockTransfers.fromWarehouseId],
    references: [warehouses.id],
  }),
  toWarehouse: one(warehouses, {
    fields: [stockTransfers.toWarehouseId],
    references: [warehouses.id],
  }),
  requestedBy: one(users, {
    fields: [stockTransfers.requestedById],
    references: [users.id],
  }),
  items: many(stockTransferItems),
  events: many(stockTransferEvents),
}));

export type StockTransferRow = typeof stockTransfers.$inferSelect;
