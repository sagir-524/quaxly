import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';
import { invitations } from './invitations';
import { notifications } from './notifications';
import { profiles } from './profiles';
import { userRoles } from './roles';

export const users = pgTable(
  'users',
  {
    id: id(),
    /** Always stored lowercased. */
    email: text().notNull(),
    name: text().notNull(),
    /** argon2id hash. Users only exist once they've accepted an invitation and set a password. */
    passwordHash: text().notNull(),
    isSuperadmin: boolean().notNull().default(false),
    /** URL of the user's avatar image. */
    avatarUrl: text(),
    /** When the account was deactivated; null while it is active. Deactivated users can't sign in. */
    deactivatedAt: timestamp({ withTimezone: true }),
    lastLoginAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex('users_email_unique').on(sql`lower(${t.email})`)],
);

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(profiles),
  sentInvitations: many(invitations, { relationName: 'invitedBy' }),
  acceptedInvitations: many(invitations, { relationName: 'acceptedBy' }),
  revokedInvitations: many(invitations, { relationName: 'revokedBy' }),
  notifications: many(notifications),
  roles: many(userRoles, { relationName: 'userRoles' }),
}));

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
