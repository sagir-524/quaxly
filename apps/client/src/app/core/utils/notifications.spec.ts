import type { Notification } from '@quaxly/shared';
import { mergeNotifications, notificationMessage } from './notifications';

function n(
  id: string,
  createdAt: string,
  readAt: string | null = null,
): Notification {
  return {
    id,
    type: 'invitation.accepted',
    data: {
      invitationId: `inv-${id}`,
      email: 'jane@example.com',
      name: 'Jane',
    },
    readAt,
    createdAt,
  };
}

const T1 = '2026-11-27T10:00:00.000Z';
const T2 = '2026-11-27T11:00:00.000Z';
const T3 = '2026-11-27T12:00:00.000Z';

describe('mergeNotifications', () => {
  it('keeps a push that a stale snapshot does not contain yet', () => {
    const snapshot = { items: [n('a', T1)], unreadCount: 1 };
    const result = mergeNotifications(snapshot, [n('b', T2)], new Set());
    expect(result.items.map((i) => i.id)).toEqual(['b', 'a']);
    expect(result.unreadCount).toBe(2);
  });

  it('does not count a push twice once the snapshot has it', () => {
    const snapshot = { items: [n('b', T2), n('a', T1)], unreadCount: 2 };
    const result = mergeNotifications(snapshot, [n('b', T2)], new Set());
    expect(result.items.map((i) => i.id)).toEqual(['b', 'a']);
    expect(result.unreadCount).toBe(2);
  });

  it('ignores pushes that just fell out of the snapshot page', () => {
    const snapshot = { items: [n('c', T3), n('b', T2)], unreadCount: 2 };
    const result = mergeNotifications(snapshot, [n('a', T1)], new Set());
    expect(result.items.map((i) => i.id)).toEqual(['c', 'b']);
    expect(result.unreadCount).toBe(2);
  });

  it('keeps locally read items read even if the snapshot is stale', () => {
    const snapshot = { items: [n('b', T2), n('a', T1)], unreadCount: 2 };
    const result = mergeNotifications(snapshot, [], new Set(['a']));
    expect(result.unreadCount).toBe(1);
    expect(result.items.find((i) => i.id === 'a')?.readAt).not.toBeNull();
  });

  it('never goes below zero', () => {
    const snapshot = { items: [n('a', T1)], unreadCount: 0 };
    expect(mergeNotifications(snapshot, [], new Set(['a'])).unreadCount).toBe(
      0,
    );
  });

  it('works before the first snapshot has loaded', () => {
    const result = mergeNotifications(undefined, [n('a', T1)], new Set());
    expect(result).toEqual({ items: [n('a', T1)], unreadCount: 1 });
  });
});

describe('notificationMessage', () => {
  it('describes accepted and declined invitations', () => {
    expect(notificationMessage(n('a', T1))).toBe(
      'Jane (jane@example.com) accepted your invitation',
    );
    expect(
      notificationMessage({
        ...n('a', T1),
        type: 'invitation.declined',
        data: { invitationId: 'x', email: 'bob@example.com', name: null },
      }),
    ).toBe('bob@example.com declined your invitation');
  });
});
