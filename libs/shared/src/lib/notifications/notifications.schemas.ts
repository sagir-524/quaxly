import * as z from 'zod/mini';
import { isoDateTimeSchema, named } from '../common/common.schemas';

/** What the inviter needs to know about the invitation someone responded to. */
const invitationResponseDataSchema = z.object({
  invitationId: z.uuid(),
  /** The invitee's email. */
  email: z.email(),
  /**
   * The invitee's name: the one they chose (accepted) or the one the inviter
   * suggested (declined, may be null).
   */
  name: z.nullable(z.string()),
});

const notificationBase = {
  id: z.uuid(),
  readAt: z.nullable(isoDateTimeSchema),
  createdAt: isoDateTimeSchema,
};

export const notificationSchema = named(
  z.discriminatedUnion('type', [
    z.object({
      ...notificationBase,
      type: z.literal('invitation.accepted'),
      data: invitationResponseDataSchema,
    }),
    z.object({
      ...notificationBase,
      type: z.literal('invitation.declined'),
      data: invitationResponseDataSchema,
    }),
  ]),
  'Notification',
);
export type Notification = z.infer<typeof notificationSchema>;
export type NotificationType = Notification['type'];

/** GET /api/notifications: the most recent notifications and the total unread count. */
export const notificationListSchema = named(
  z.object({
    items: z.array(notificationSchema),
    unreadCount: z.number().check(z.int(), z.nonnegative()),
  }),
  'NotificationList',
);
export type NotificationList = z.infer<typeof notificationListSchema>;

// ── Realtime (Socket.IO) ────────────────────────────────────────────────────

/** Socket.IO endpoint path. Lives under /api so the access-token cookie is sent. */
export const REALTIME_PATH = '/api/realtime';

/** Events the server pushes to a signed-in user's sockets. */
export const RealtimeEvent = {
  /** Payload: `Notification`. */
  NotificationNew: 'notification:new',
  /** Payload: `NotificationsReadEvent` (sent so other tabs/devices stay in sync). */
  NotificationsRead: 'notifications:read',
  /** No payload: the user's roles or permissions changed; re-read GET /api/auth/me. */
  PermissionsChanged: 'permissions:changed',
} as const;

export type NotificationsReadEvent = { ids: string[] } | { all: true };
