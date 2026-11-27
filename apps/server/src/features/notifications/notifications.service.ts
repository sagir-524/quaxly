import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  type Notification,
  type NotificationList,
  type NotificationsReadEvent,
  RealtimeEvent,
} from '@quaxly/shared';
import { and, desc, eq, isNull } from 'drizzle-orm';
import { Database, type DbExecutor, InjectDb } from '../../core/database';
import {
  type InvitationNotificationData,
  type NotificationRow,
  type NotificationType,
  notifications,
} from '../../core/database/schema';
import { RealtimeService } from '../realtime';

export interface NewNotification {
  recipientId: string;
  type: NotificationType;
  data: InvitationNotificationData;
}

/** A notification and who it is for, as returned by `create()` and taken by `publish()`. */
export interface CreatedNotification {
  recipientId: string;
  notification: Notification;
}

const LIST_LIMIT = 20;

/**
 * In-app notifications: stored in Postgres, pushed over Socket.IO.
 *
 * Write the row in the same transaction as the event it reports (`create(tx, …)`),
 * and push it only after that transaction commits (`publish()`). That way a push
 * never announces something that was rolled back, and a push lost to a crash or a
 * disconnected client is still delivered: clients re-read the list on (re)connect.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly realtime: RealtimeService,
  ) {}

  /** Inserts a notification, inside the caller's transaction when given one. */
  async create(
    executor: DbExecutor,
    input: NewNotification,
  ): Promise<CreatedNotification> {
    const [row] = await executor
      .insert(notifications)
      .values(input)
      .returning();
    return { recipientId: row.recipientId, notification: toNotification(row) };
  }

  /**
   * Pushes a committed notification to the recipient's open sockets. Never throws:
   * the notification is already stored, so a failed push must not fail the request.
   */
  publish({ recipientId, notification }: CreatedNotification): void {
    try {
      this.realtime.emitToUser(
        recipientId,
        RealtimeEvent.NotificationNew,
        notification,
      );
    } catch (err) {
      this.logger.warn(
        { err, notificationId: notification.id, recipientId },
        'Failed to push notification; the client will pick it up on reconnect',
      );
    }
  }

  async list(userId: string): Promise<NotificationList> {
    const [rows, unreadCount] = await Promise.all([
      this.db.query.notifications.findMany({
        where: eq(notifications.recipientId, userId),
        orderBy: [desc(notifications.createdAt), desc(notifications.id)],
        limit: LIST_LIMIT,
      }),
      this.db.$count(notifications, unreadOf(userId)),
    ]);
    return { items: rows.map(toNotification), unreadCount };
  }

  /** Idempotent: marking an already-read notification succeeds without changes. */
  async markRead(userId: string, id: string): Promise<void> {
    const [row] = await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, id), unreadOf(userId)))
      .returning({ id: notifications.id });

    if (row) {
      this.syncRead(userId, { ids: [row.id] });
      return;
    }
    const exists = await this.db.query.notifications.findFirst({
      columns: { id: true },
      where: and(
        eq(notifications.id, id),
        eq(notifications.recipientId, userId),
      ),
    });
    if (!exists) throw new NotFoundException('Notification not found');
  }

  async markAllRead(userId: string): Promise<void> {
    const rows = await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(unreadOf(userId))
      .returning({ id: notifications.id });
    if (rows.length) this.syncRead(userId, { all: true });
  }

  /** Tells the user's other tabs and devices, so their unread badges stay in sync. */
  private syncRead(userId: string, event: NotificationsReadEvent): void {
    try {
      this.realtime.emitToUser(userId, RealtimeEvent.NotificationsRead, event);
    } catch (err) {
      this.logger.warn({ err, userId }, 'Failed to push read state');
    }
  }
}

const unreadOf = (userId: string) =>
  and(eq(notifications.recipientId, userId), isNull(notifications.readAt));

function toNotification(row: NotificationRow): Notification {
  return {
    id: row.id,
    type: row.type,
    data: row.data,
    readAt: row.readAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
