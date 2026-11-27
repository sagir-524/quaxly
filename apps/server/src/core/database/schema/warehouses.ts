import { relations, sql } from 'drizzle-orm';
import {
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';
import { addresses } from './addresses';

/** A place stock is kept. Owns its address (deleted with the warehouse). */
export const warehouses = pgTable(
  'warehouses',
  {
    id: id(),
    name: text().notNull(),
    description: text(),
    /** E.164, e.g. "+8801712345678". */
    phone: text(),
    addressId: uuid()
      .notNull()
      .references(() => addresses.id, { onDelete: 'restrict' }),
    /** Soft delete: while set, the warehouse is deactivated (reversible). */
    deactivatedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('warehouses_name_unique').on(sql`lower(${t.name})`),
    index('warehouses_address_id_idx').on(t.addressId),
  ],
);

export const warehousesRelations = relations(warehouses, ({ one }) => ({
  address: one(addresses, {
    fields: [warehouses.addressId],
    references: [addresses.id],
  }),
}));

export type WarehouseRow = typeof warehouses.$inferSelect;
