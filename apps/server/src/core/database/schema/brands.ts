import { sql } from 'drizzle-orm';
import { pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';

/** A product brand. */
export const brands = pgTable(
  'brands',
  {
    id: id(),
    name: text().notNull(),
    description: text(),
    /** https URL of the logo image. */
    logoUrl: text(),
    websiteUrl: text(),
    /** Soft delete: while set, the brand is deactivated (reversible). */
    deactivatedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex('brands_name_unique').on(sql`lower(${t.name})`)],
);

export type BrandRow = typeof brands.$inferSelect;
