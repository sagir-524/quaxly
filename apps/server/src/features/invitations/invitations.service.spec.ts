import { NotFoundException } from '@nestjs/common';

const noopDecorator = () => () => undefined;
jest.mock('../../core/config', () => ({ AppConfigService: class {} }));
jest.mock('../../core/database', () => ({ InjectDb: noopDecorator }));
jest.mock('../../core/mail', () => ({ MailService: class {} }));
jest.mock('../notifications', () => ({ NotificationsService: class {} }));
jest.mock('./invitation.mail', () => ({ InvitationMail: class {} }));

import type { AppConfigService } from '../../core/config';
import type { Database } from '../../core/database';
import type { MailService } from '../../core/mail';
import type { NotificationsService } from '../notifications';
import { InvitationsService } from './invitations.service';

const INVITATION = {
  id: '01a218b2-5311-7d0c-8572-86fa7f306cc0',
  email: 'jane@example.com',
  name: 'Jane',
  invitedById: '01a218b2-5311-7d0c-8572-86fa7f306cc1',
};

function setup(declined: Array<typeof INVITATION>) {
  const order: string[] = [];
  const tx = {
    update: jest.fn(() => ({
      set: jest.fn(() => ({
        where: jest.fn(() => ({
          returning: jest.fn().mockResolvedValue(declined),
        })),
      })),
    })),
  };
  const db = {
    transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => {
      const result = await fn(tx);
      order.push('commit');
      return result;
    }),
  };
  const created = { recipientId: INVITATION.invitedById, notification: {} };
  const notifications = {
    create: jest.fn(async () => (order.push('create'), created)),
    publish: jest.fn(() => order.push('publish')),
  };
  const service = new InvitationsService(
    db as unknown as Database,
    {} as AppConfigService,
    {} as MailService,
    notifications as unknown as NotificationsService,
  );
  return { service, tx, notifications, order, created };
}

describe('InvitationsService.decline', () => {
  it('404s without notifying when the invitation is no longer open', async () => {
    const { service, notifications } = setup([]);
    await expect(service.decline('x'.repeat(43))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(notifications.create).not.toHaveBeenCalled();
    expect(notifications.publish).not.toHaveBeenCalled();
  });

  it('stores the notification in the transaction and pushes it after commit', async () => {
    const { service, tx, notifications, order, created } = setup([INVITATION]);
    await service.decline('x'.repeat(43));

    expect(notifications.create).toHaveBeenCalledTimes(1);
    expect(notifications.create).toHaveBeenCalledWith(tx, {
      recipientId: INVITATION.invitedById,
      type: 'invitation.declined',
      data: {
        invitationId: INVITATION.id,
        email: INVITATION.email,
        name: INVITATION.name,
      },
    });
    expect(notifications.publish).toHaveBeenCalledWith(created);
    expect(order).toEqual(['create', 'commit', 'publish']);
  });
});
