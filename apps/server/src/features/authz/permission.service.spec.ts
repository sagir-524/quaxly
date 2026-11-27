const noopDecorator = () => () => undefined;
jest.mock('../../core/database', () => ({ InjectDb: noopDecorator }));
jest.mock('../../core/redis', () => ({ InjectRedis: noopDecorator }));

import { ForbiddenException } from '@nestjs/common';
import { PERMISSION_KEYS } from '@quaxly/shared';
import type Redis from 'ioredis';
import type { Database } from '../../core/database';
import { PermissionService } from './permission.service';

/** A drizzle-like chain whose terminal call resolves to `rows`. */
function selectChain(rows: unknown[]) {
  const chain: Record<string, jest.Mock> = {};
  for (const m of ['from', 'innerJoin', 'leftJoin', 'where']) {
    chain[m] = jest.fn(() => chain);
  }
  chain.orderBy = jest.fn(async () => rows);
  // `invalidateRole` awaits the chain right after `where`.
  (chain as unknown as PromiseLike<unknown[]>).then = ((
    resolve: (v: unknown[]) => void,
  ) => resolve(rows)) as never;
  return chain;
}

function setup(rows: unknown[] = []) {
  const store = new Map<string, string>();
  const redis = {
    get: jest.fn(async (k: string) => store.get(k) ?? null),
    set: jest.fn(async (k: string, v: string) => void store.set(k, v)),
    del: jest.fn(async (...keys: string[]) => keys.forEach((k) => store.delete(k))),
  };
  const db = { select: jest.fn(() => selectChain(rows)) };
  const service = new PermissionService(
    db as unknown as Database,
    redis as unknown as Redis,
  );
  return { service, db, redis, store };
}

const member = { id: 'u1', isSuperadmin: false };
const ROWS = [
  { roleId: 'r1', roleName: 'Auditor', permission: 'roles.view' },
  { roleId: 'r1', roleName: 'Auditor', permission: 'users.view' },
  { roleId: 'r1', roleName: 'Auditor', permission: 'gone.permission' },
];

describe('PermissionService', () => {
  it('gives superadmins every permission without touching the database or Redis', async () => {
    const { service, db, redis } = setup();
    const access = await service.getAccess({ id: 'sa', isSuperadmin: true });
    expect(access).toEqual({ roles: [], permissions: PERMISSION_KEYS });
    expect(await service.can({ id: 'sa', isSuperadmin: true }, 'roles.manage')).toBe(true);
    expect(db.select).not.toHaveBeenCalled();
    expect(redis.get).not.toHaveBeenCalled();
  });

  it('loads active roles once, then serves them from the cache', async () => {
    const { service, db } = setup(ROWS);
    const access = await service.getAccess(member);
    expect(access).toEqual({
      roles: [{ id: 'r1', name: 'Auditor' }],
      permissions: ['users.view', 'roles.view'],
    });
    await service.getAccess(member);
    expect(db.select).toHaveBeenCalledTimes(1);
  });

  it('reloads after the cache is invalidated', async () => {
    const { service, db } = setup(ROWS);
    await service.getAccess(member);
    await service.invalidateUsers([member.id]);
    await service.getAccess(member);
    expect(db.select).toHaveBeenCalledTimes(2);
  });

  it('invalidates every holder of a role', async () => {
    const { service, redis } = setup([{ userId: 'u1' }, { userId: 'u2' }]);
    await expect(service.invalidateRole('r1')).resolves.toEqual(['u1', 'u2']);
    expect(redis.del).toHaveBeenCalledWith('authz:access:u1', 'authz:access:u2');
  });

  it('throws 403 when a permission is missing', async () => {
    const { service } = setup(ROWS);
    await expect(service.assert(member, 'roles.view')).resolves.toBeUndefined();
    await expect(service.assert(member, 'roles.manage')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
