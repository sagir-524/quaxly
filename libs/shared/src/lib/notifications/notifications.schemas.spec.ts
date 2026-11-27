import {
  notificationListSchema,
  notificationSchema,
} from './notifications.schemas';

const data = {
  invitationId: '0195f0a0-0000-7000-8000-000000000001',
  email: 'jane@example.com',
  name: 'Jane',
};

describe('notification schemas', () => {
  it('accepts each invitation notification type', () => {
    for (const type of ['invitation.accepted', 'invitation.declined']) {
      expect(
        notificationSchema.safeParse({
          id: '0195f0a0-0000-7000-8000-000000000002',
          type,
          data,
          readAt: null,
          createdAt: '2026-11-27T10:00:00.000Z',
        }).success,
      ).toBe(true);
    }
  });

  it('rejects unknown notification types', () => {
    expect(
      notificationSchema.safeParse({
        id: '0195f0a0-0000-7000-8000-000000000002',
        type: 'something.else',
        data,
        readAt: null,
        createdAt: '2026-11-27T10:00:00.000Z',
      }).success,
    ).toBe(false);
  });

  it('requires a non-negative integer unread count', () => {
    expect(
      notificationListSchema.safeParse({ items: [], unreadCount: -1 }).success,
    ).toBe(false);
    expect(
      notificationListSchema.safeParse({ items: [], unreadCount: 0 }).success,
    ).toBe(true);
  });
});
