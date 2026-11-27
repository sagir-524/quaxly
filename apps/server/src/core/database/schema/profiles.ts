import { relations, sql } from 'drizzle-orm';
import { check, index, pgTable, text, uuid } from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';
import { addresses } from './addresses';
import { users } from './users';

/** Optional personal details of a user (1:1). Created on the user's first profile save. */
export const profiles = pgTable(
  'profiles',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** E.164, e.g. "+8801712345678". */
    phone: text(),
    bio: text(),
    facebookUrl: text(),
    linkedinUrl: text(),
    xUrl: text(),
    instagramUrl: text(),
    addressId: uuid().references(() => addresses.id, { onDelete: 'set null' }),
    ...timestamps,
  },
  (t) => [
    index('profiles_address_id_idx').on(t.addressId),
    check('profiles_bio_length', sql`char_length(${t.bio}) <= 500`),
  ],
);

export const profilesRelations = relations(profiles, ({ one }) => ({
  user: one(users, { fields: [profiles.userId], references: [users.id] }),
  address: one(addresses, {
    fields: [profiles.addressId],
    references: [addresses.id],
  }),
}));

export type Profile = typeof profiles.$inferSelect;
export type NewProfile = typeof profiles.$inferInsert;
