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
import { invitationRoles } from './roles';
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

    /** When the invitee declined it (anonymous: they have no account). */
    declinedAt: timestamp({ withTimezone: true }),

    /** Who cancelled it (also set when a newer invitation to the same email supersedes it). */
    revokedById: uuid().references(() => users.id, { onDelete: 'restrict' }),
    revokedAt: timestamp({ withTimezone: true }),

    ...timestamps,
  },
  (t) => [
    // At most one open invitation per email.
    uniqueIndex('invitations_pending_email_unique')
      .on(sql`lower(${t.email})`)
      .where(
        sql`${t.acceptedAt} is null and ${t.declinedAt} is null and ${t.revokedAt} is null`,
      ),
    index('invitations_invited_by_idx').on(t.invitedById),
    check(
      'invitations_accepted_consistent',
      sql`(${t.acceptedAt} is null) = (${t.acceptedById} is null)`,
    ),
    check(
      'invitations_revoked_consistent',
      sql`(${t.revokedAt} is null) = (${t.revokedById} is null)`,
    ),
    // Accepted, declined and revoked are final and mutually exclusive.
    check(
      'invitations_single_outcome',
      sql`num_nonnulls(${t.acceptedAt}, ${t.declinedAt}, ${t.revokedAt}) <= 1`,
    ),
  ],
);

export const invitationsRelations = relations(invitations, ({ one, many }) => ({
  roles: many(invitationRoles),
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

export type Invitation = typeof invitations.$inferSelect;
