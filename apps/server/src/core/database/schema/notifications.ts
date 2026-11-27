import { relations, sql } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';
import { users } from './users';

export type NotificationType = 'invitation.accepted' | 'invitation.declined';

/** Payload of the invitation notification types. */
export interface InvitationNotificationData {
  invitationId: string;
  email: string;
  name: string | null;
}

/**
 * In-app notifications. Rows are written in the same transaction as the event they
 * describe, then pushed to the recipient over Socket.IO after commit; clients
 * re-read this table on (re)connect, so a missed push is never a lost notification.
 */
export const notifications = pgTable(
  'notifications',
  {
    id: id(),
    recipientId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text().$type<NotificationType>().notNull(),
    data: jsonb().$type<InvitationNotificationData>().notNull(),
    readAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    index('notifications_recipient_created_idx').on(
      t.recipientId,
      t.createdAt.desc(),
    ),
    index('notifications_recipient_unread_idx')
      .on(t.recipientId)
      .where(sql`${t.readAt} is null`),
  ],
);

export const notificationsRelations = relations(notifications, ({ one }) => ({
  recipient: one(users, {
    fields: [notifications.recipientId],
    references: [users.id],
  }),
}));

export type NotificationRow = typeof notifications.$inferSelect;
