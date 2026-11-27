import { NotFoundException } from '@nestjs/common';

const noopDecorator = () => () => undefined;
jest.mock('../../core/config', () => ({ AppConfigService: class {} }));
jest.mock('../../core/database', () => ({ InjectDb: noopDecorator }));
jest.mock('../../core/mail', () => ({ MailService: class {} }));
jest.mock('../notifications', () => ({ NotificationsService: class {} }));
jest.mock('./invitation.mail', () => ({ InvitationMail: class {} }));
jest.mock('../roles', () => ({ RolesService: class {} }));

import type { AppConfigService } from '../../core/config';
import type { Database } from '../../core/database';
import type { MailService } from '../../core/mail';
import type { NotificationsService } from '../notifications';
import type { RolesService } from '../roles';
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
    {} as RolesService,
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

describe('InvitationsService.revoke', () => {
  function revokeSetup(updated: unknown[], existing: unknown) {
    const where = jest.fn(() => ({
      returning: jest.fn().mockResolvedValue(updated),
    }));
    const db = {
      update: jest.fn(() => ({ set: jest.fn(() => ({ where })) })),
      query: {
        invitations: { findFirst: jest.fn().mockResolvedValue(existing) },
      },
    };
    const service = new InvitationsService(
      db as unknown as Database,
      {} as AppConfigService,
      {} as MailService,
      {} as NotificationsService,
      {} as RolesService,
    );
    return { service, db };
  }

  it("404s on someone else's invitation for a non-superadmin (not visible to them)", async () => {
    const { service } = revokeSetup([], undefined);
    await expect(
      service.revoke(INVITATION.id, { id: 'other-user', isSuperadmin: false }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('revokes an open invitation the viewer may see', async () => {
    const { service } = revokeSetup([{ id: INVITATION.id }], undefined);
    await expect(
      service.revoke(INVITATION.id, { id: 'sa', isSuperadmin: true }),
    ).resolves.toBeUndefined();
  });
});
