import { NotFoundException } from '@nestjs/common';

// Several Nest packages (@nestjs/config, /mail, /jwt) ship as ESM, which Jest doesn't load.
// The service only needs their class tokens and decorators, so stub them.
const noopDecorator = () => () => undefined;
jest.mock('../../core/config', () => ({ AppConfigService: class {} }));
jest.mock('../../core/database', () => ({ InjectDb: noopDecorator }));
jest.mock('../../core/redis', () => ({ InjectRedis: noopDecorator }));
jest.mock('../../core/mail', () => ({ MailService: class {} }));
jest.mock('./token.service', () => ({ TokenService: class {} }));
jest.mock('./password-reset.mail', () => ({ PasswordResetMail: class {} }));

import type { AppConfigService } from '../../core/config';
import { hashToken } from '../../core/crypto';
import type { Database } from '../../core/database';
import type { MailService } from '../../core/mail';
import { PasswordResetMail } from './password-reset.mail';
import { PasswordResetService } from './password-reset.service';
import type { TokenService } from './token.service';

const USER = {
  id: '01a218b2-5311-7d0c-8572-86fa7f306cc0',
  email: 'ada@example.com',
  name: 'Ada',
  deactivatedAt: null as Date | null,
};

/** Minimal in-memory Redis covering the commands the service uses. */
function fakeRedis() {
  const store = new Map<string, string>();
  const ttls = new Map<string, number>();
  const set = (
    key: string,
    value: string,
    _ex?: string,
    ttl?: number,
    nx?: string,
  ) => {
    if (nx === 'NX' && store.has(key)) return null;
    store.set(key, value);
    if (ttl) ttls.set(key, ttl);
    return 'OK';
  };
  const del = (...keys: string[]) => keys.forEach((k) => store.delete(k));
  const redis = {
    store,
    ttls,
    set: jest.fn(async (...args: Parameters<typeof set>) => set(...args)),
    get: jest.fn(async (key: string) => store.get(key) ?? null),
    getdel: jest.fn(async (key: string) => {
      const value = store.get(key) ?? null;
      store.delete(key);
      return value;
    }),
    del: jest.fn(async (...keys: string[]) => del(...keys)),
    multi: jest.fn(() => {
      const ops: Array<() => void> = [];
      const tx = {
        del: (...keys: string[]) => (ops.push(() => del(...keys)), tx),
        set: (...args: Parameters<typeof set>) => (
          ops.push(() => set(...args)),
          tx
        ),
        exec: async () => ops.forEach((op) => op()),
      };
      return tx;
    }),
  };
  return redis;
}

function setup(user: typeof USER | null = USER) {
  const redis = fakeRedis();
  const updateWhere = jest.fn().mockResolvedValue(undefined);
  const db = {
    query: { users: { findFirst: jest.fn().mockResolvedValue(user) } },
    update: jest.fn(() => ({ set: jest.fn(() => ({ where: updateWhere })) })),
  };
  const config = {
    get: (key: string) =>
      ({ PASSWORD_RESET_TTL_MINUTES: 30, APP_URL: 'http://localhost:4200' })[
        key
      ],
  };
  const mail = { enqueue: jest.fn().mockResolvedValue(undefined) };
  const tokens = { revokeAll: jest.fn().mockResolvedValue(undefined) };
  const service = new PasswordResetService(
    db as unknown as Database,
    redis as never,
    config as unknown as AppConfigService,
    mail as unknown as MailService,
    tokens as unknown as TokenService,
  );
  /** The raw token from the last queued email. */
  const lastToken = () => {
    const data = mail.enqueue.mock.calls.at(-1)?.[2] as { resetUrl: string };
    return new URL(data.resetUrl).searchParams.get('token') as string;
  };
  return { service, redis, db, mail, tokens, lastToken, updateWhere };
}

describe('PasswordResetService', () => {
  it('stores only the token hash with a 30 minute TTL and emails the link', async () => {
    const { service, redis, mail, lastToken } = setup();
    await service.request('ADA@example.com', 'req-1');

    expect(mail.enqueue).toHaveBeenCalledWith(
      PasswordResetMail,
      USER.email,
      expect.objectContaining({ name: 'Ada', ttlMinutes: 30 }),
      { reqId: 'req-1' },
    );
    const token = lastToken();
    expect(token).toBeTruthy();
    const key = `auth:password-reset:${hashToken(token)}`;
    expect(redis.store.get(key)).toBe(USER.id);
    expect(redis.ttls.get(key)).toBe(1800);
    expect([...redis.store.keys()].join()).not.toContain(token);
  });

  it('sends nothing for unknown or deactivated accounts', async () => {
    const unknown = setup(null);
    await unknown.service.request('nobody@example.com');
    expect(unknown.mail.enqueue).not.toHaveBeenCalled();

    const inactive = setup({ ...USER, deactivatedAt: new Date() });
    await inactive.service.request(USER.email);
    expect(inactive.mail.enqueue).not.toHaveBeenCalled();
  });

  it('throttles repeated requests', async () => {
    const { service, mail } = setup();
    await service.request(USER.email);
    await service.request(USER.email);
    expect(mail.enqueue).toHaveBeenCalledTimes(1);
  });

  it('invalidates the previous link when a new one is requested', async () => {
    const { service, redis, lastToken } = setup();
    await service.request(USER.email);
    const first = lastToken();
    redis.store.delete(`auth:password-reset-cooldown:${USER.id}`);
    await service.request(USER.email);

    await expect(service.verify(first)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.verify(lastToken())).resolves.toBeUndefined();
  });

  it('resets the password once, then revokes every session', async () => {
    const { service, tokens, updateWhere, lastToken } = setup();
    await service.request(USER.email);
    const token = lastToken();

    await service.reset(token, 'a brand new password');
    expect(updateWhere).toHaveBeenCalledTimes(1);
    expect(tokens.revokeAll).toHaveBeenCalledWith(USER.id);

    await expect(
      service.reset(token, 'another password!'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.verify(token)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('rejects unknown tokens', async () => {
    const { service } = setup();
    await expect(service.verify('x'.repeat(43))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.reset('x'.repeat(43), 'whatever password'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
