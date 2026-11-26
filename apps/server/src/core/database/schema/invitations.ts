import { relations, sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';
import { users } from './users';

export const invitations = pgTable(
  'invitations',
  {
    id: id(),
    /** Always stored lowercased. */
    email: text().notNull(),
    /** Optional display name suggested by the inviter; the invitee can change it on accept. */
    name: text(),
    /** sha256 (hex) of the token sent by email. The raw token is never stored. */
    tokenHash: text().notNull().unique(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),

    /** Who sent the invitation. */
    invitedById: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),

    /** The user account created when the invitation was accepted. */
    acceptedById: uuid()
      .unique()
      .references(() => users.id, { onDelete: 'restrict' }),
    acceptedAt: timestamp({ withTimezone: true }),

    /** Who cancelled it (also set when a newer invitation to the same email supersedes it). */
    revokedById: uuid().references(() => users.id, { onDelete: 'restrict' }),
    revokedAt: timestamp({ withTimezone: true }),

    ...timestamps,
  },
  (t) => [
    // At most one open invitation per email.
    uniqueIndex('invitations_pending_email_unique')
      .on(sql`lower(${t.email})`)
      .where(sql`${t.acceptedAt} is null and ${t.revokedAt} is null`),
    index('invitations_invited_by_idx').on(t.invitedById),
    check(
      'invitations_accepted_consistent',
      sql`(${t.acceptedAt} is null) = (${t.acceptedById} is null)`,
    ),
    check(
      'invitations_revoked_consistent',
      sql`(${t.revokedAt} is null) = (${t.revokedById} is null)`,
    ),
    check(
      'invitations_not_accepted_and_revoked',
      sql`${t.acceptedAt} is null or ${t.revokedAt} is null`,
    ),
  ],
);

export const invitationsRelations = relations(invitations, ({ one }) => ({
  invitedBy: one(users, {
    fields: [invitations.invitedById],
    references: [users.id],
    relationName: 'invitedBy',
  }),
  acceptedBy: one(users, {
    fields: [invitations.acceptedById],
    references: [users.id],
    relationName: 'acceptedBy',
  }),
  revokedBy: one(users, {
    fields: [invitations.revokedById],
    references: [users.id],
    relationName: 'revokedBy',
  }),
}));

export const usersRelations = relations(users, ({ many }) => ({
  sentInvitations: many(invitations, { relationName: 'invitedBy' }),
  acceptedInvitations: many(invitations, { relationName: 'acceptedBy' }),
  revokedInvitations: many(invitations, { relationName: 'revokedBy' }),
}));

export type Invitation = typeof invitations.$inferSelect;
