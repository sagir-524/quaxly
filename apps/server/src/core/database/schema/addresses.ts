import { sql } from 'drizzle-orm';
import { check, pgTable, text } from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';

/**
 * A postal address. Owner-agnostic: tables that need an address reference it with an FK
 * (`profiles`, `warehouses` and `suppliers` today). Each address belongs to one owner,
 * which deletes it when the address is removed or the owner is deleted.
 */
export const addresses = pgTable(
  'addresses',
  {
    id: id(),
    /** Optional human label, e.g. "Main warehouse". */
    label: text(),
    line1: text().notNull(),
    line2: text(),
    city: text().notNull(),
    /** State, province or region. */
    state: text(),
    postalCode: text(),
    /** ISO 3166-1 alpha-2 code, uppercase (e.g. "BD"). */
    country: text().notNull(),
    ...timestamps,
  },
  (t) => [
    check(
      'addresses_country_iso2',
      sql`char_length(${t.country}) = 2 and ${t.country} = upper(${t.country})`,
    ),
  ],
);

export type Address = typeof addresses.$inferSelect;
export type NewAddress = typeof addresses.$inferInsert;
