import { NotFoundException } from '@nestjs/common';

const noopDecorator = () => () => undefined;
jest.mock('../../core/database', () => ({ InjectDb: noopDecorator }));
jest.mock('../realtime', () => ({ RealtimeService: class {} }));

import { RealtimeEvent } from '@quaxly/shared';
import type { Database } from '../../core/database';
import type { RealtimeService } from '../realtime';
import { NotificationsService } from './notifications.service';

const USER_ID = '01a218b2-5311-7d0c-8572-86fa7f306cc0';
const NOTIFICATION_ID = '01a218b2-5311-7d0c-8572-86fa7f306cc1';

const created = {
  recipientId: USER_ID,
  notification: {
    id: NOTIFICATION_ID,
    type: 'invitation.accepted' as const,
    data: {
      invitationId: '01a218b2-5311-7d0c-8572-86fa7f306cc2',
      email: 'jane@example.com',
      name: 'Jane',
    },
    readAt: null,
    createdAt: '2026-11-27T10:00:00.000Z',
  },
};

function setup({
  updated = [] as Array<{ id: string }>,
  existing = null as { id: string } | null,
} = {}) {
  const realtime = { emitToUser: jest.fn() };
  const returning = jest.fn().mockResolvedValue(updated);
  const db = {
    update: jest.fn(() => ({
      set: jest.fn(() => ({ where: jest.fn(() => ({ returning })) })),
    })),
    query: {
      notifications: { findFirst: jest.fn().mockResolvedValue(existing) },
    },
  };
  const service = new NotificationsService(
    db as unknown as Database,
    realtime as unknown as RealtimeService,
  );
  return { service, realtime, db };
}

describe('NotificationsService', () => {
  describe('publish', () => {
    it("pushes the notification to the recipient's sockets", () => {
      const { service, realtime } = setup();
      service.publish(created);
      expect(realtime.emitToUser).toHaveBeenCalledWith(
        USER_ID,
        RealtimeEvent.NotificationNew,
        created.notification,
      );
    });

    it('never throws when the push fails (the row is already stored)', () => {
      const { service, realtime } = setup();
      realtime.emitToUser.mockImplementation(() => {
        throw new Error('redis down');
      });
      expect(() => service.publish(created)).not.toThrow();
    });
  });

  describe('markRead', () => {
    it("syncs the read state to the owner's other sockets", async () => {
      const { service, realtime } = setup({
        updated: [{ id: NOTIFICATION_ID }],
      });
      await service.markRead(USER_ID, NOTIFICATION_ID);
      expect(realtime.emitToUser).toHaveBeenCalledWith(
        USER_ID,
        RealtimeEvent.NotificationsRead,
        { ids: [NOTIFICATION_ID] },
      );
    });

    it('is idempotent for an already-read notification', async () => {
      const { service, realtime } = setup({
        existing: { id: NOTIFICATION_ID },
      });
      await expect(
        service.markRead(USER_ID, NOTIFICATION_ID),
      ).resolves.toBeUndefined();
      expect(realtime.emitToUser).not.toHaveBeenCalled();
    });

    it("404s for a missing (or someone else's) notification", async () => {
      const { service } = setup();
      await expect(
        service.markRead(USER_ID, NOTIFICATION_ID),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('markAllRead', () => {
    it('only pushes when something changed', async () => {
      const { service, realtime } = setup();
      await service.markAllRead(USER_ID);
      expect(realtime.emitToUser).not.toHaveBeenCalled();
    });
  });
});
