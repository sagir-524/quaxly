import type { Notification, NotificationList } from '@quaxly/shared';

/**
 * Combines the last server snapshot (GET /api/notifications) with what arrived
 * since over the socket.
 *
 * A snapshot can be older than a push: the reload sent on reconnect may read the
 * table just before a notification commits, and its response can arrive after
 * that notification's push. So pushes are never dropped when a snapshot lands.
 * They are merged by id, and only those missing from the snapshot add to the
 * unread count. Ids marked read locally stay read even if a stale snapshot
 * still has them unread.
 */
export function mergeNotifications(
  snapshot: NotificationList | undefined,
  pushed: readonly Notification[],
  readIds: ReadonlySet<string>,
): NotificationList {
  const base = snapshot?.items ?? [];
  const known = new Set(base.map((n) => n.id));
  const oldest = base.at(-1)?.createdAt;
  // Missing from the snapshot and newer than its oldest item: it committed after the
  // snapshot was read. (Older ones just fell out of the snapshot's page.)
  const extra = pushed.filter(
    (n) => !known.has(n.id) && (!oldest || n.createdAt >= oldest),
  );

  let unreadCount = snapshot?.unreadCount ?? 0;
  for (const n of base) if (!n.readAt && readIds.has(n.id)) unreadCount--;
  for (const n of extra) if (!n.readAt && !readIds.has(n.id)) unreadCount++;

  const items = [...extra, ...base]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((n) =>
      !n.readAt && readIds.has(n.id) ? { ...n, readAt: n.createdAt } : n,
    );
  return { items, unreadCount: Math.max(0, unreadCount) };
}

/** One line describing a notification, for the bell list and the toast. */
export function notificationMessage(n: Notification): string {
  const who = n.data.name ? `${n.data.name} (${n.data.email})` : n.data.email;
  switch (n.type) {
    case 'invitation.accepted':
      return `${who} accepted your invitation`;
    case 'invitation.declined':
      return `${who} declined your invitation`;
  }
}
