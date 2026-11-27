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

/** A company products are bought from. Owns its optional address. */
export const suppliers = pgTable(
  'suppliers',
  {
    id: id(),
    name: text().notNull(),
    /** The person to talk to at the supplier. */
    contactName: text(),
    email: text(),
    /** E.164, e.g. "+8801712345678". */
    phone: text(),
    websiteUrl: text(),
    notes: text(),
    addressId: uuid().references(() => addresses.id, { onDelete: 'set null' }),
    /** Soft delete: while set, the supplier is deactivated (reversible). */
    deactivatedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('suppliers_name_unique').on(sql`lower(${t.name})`),
    index('suppliers_address_id_idx').on(t.addressId),
  ],
);

export const suppliersRelations = relations(suppliers, ({ one }) => ({
  address: one(addresses, {
    fields: [suppliers.addressId],
    references: [addresses.id],
  }),
}));

export type SupplierRow = typeof suppliers.$inferSelect;
