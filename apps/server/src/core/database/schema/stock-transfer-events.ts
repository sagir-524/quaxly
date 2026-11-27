import { STOCK_TRANSFER_STATUSES, type StockTransferStatus } from '@quaxly/shared';
import { relations, sql } from 'drizzle-orm';
import { check, index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { id } from './_columns';
import { sqlList } from './_stock-columns';
import { stockTransfers } from './stock-transfers';
import { users } from './users';

/**
 * The status history of a transfer: one row per change, written in the same
 * transaction as the change. Append only.
 */
export const stockTransferEvents = pgTable(
  'stock_transfer_events',
  {
    id: id(),
    transferId: uuid()
      .notNull()
      .references(() => stockTransfers.id, { onDelete: 'cascade' }),
    /** Null for the row that created the transfer. */
    fromStatus: text().$type<StockTransferStatus>(),
    toStatus: text().$type<StockTransferStatus>().notNull(),
    actorId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    /** The cancel reason, or an optional comment. */
    note: text(),
    /** The ETA given on approval. */
    estimatedDeliveryAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('stock_transfer_events_transfer_created_idx').on(t.transferId, t.createdAt),
    index('stock_transfer_events_actor_idx').on(t.actorId),
    check(
      'stock_transfer_events_status_valid',
      sql`${t.toStatus} in (${sqlList(STOCK_TRANSFER_STATUSES)}) and (${t.fromStatus} is null or ${t.fromStatus} in (${sqlList(STOCK_TRANSFER_STATUSES)}))`,
    ),
  ],
);

export const stockTransferEventsRelations = relations(stockTransferEvents, ({ one }) => ({
  transfer: one(stockTransfers, {
    fields: [stockTransferEvents.transferId],
    references: [stockTransfers.id],
  }),
  actor: one(users, {
    fields: [stockTransferEvents.actorId],
    references: [users.id],
  }),
}));

export type StockTransferEventRow = typeof stockTransferEvents.$inferSelect;
