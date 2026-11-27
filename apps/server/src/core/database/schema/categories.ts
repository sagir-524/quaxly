import { relations, sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';

/**
 * A product category. Categories form a tree through `parentId`; products are
 * linked to them through `productCategoryLinks` (see ./products).
 */
export const categories = pgTable(
  'categories',
  {
    id: id(),
    name: text().notNull(),
    description: text(),
    /** Null for a top-level category. A parent with children can't be deleted. */
    parentId: uuid().references((): AnyPgColumn => categories.id, {
      onDelete: 'restrict',
    }),
    /** Soft delete: while set, the category is deactivated (reversible). */
    deactivatedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    // Names are unique among siblings (top-level categories count as siblings).
    uniqueIndex('categories_parent_name_unique').on(
      sql`coalesce(${t.parentId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
      sql`lower(${t.name})`,
    ),
    index('categories_parent_id_idx').on(t.parentId),
  ],
);

export const categoriesRelations = relations(categories, ({ one, many }) => ({
  parent: one(categories, {
    fields: [categories.parentId],
    references: [categories.id],
    relationName: 'categoryParent',
  }),
  children: many(categories, { relationName: 'categoryParent' }),
}));

export type CategoryRow = typeof categories.$inferSelect;
