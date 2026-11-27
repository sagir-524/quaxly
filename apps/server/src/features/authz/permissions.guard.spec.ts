import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

jest.mock('./permission.service', () => ({ PermissionService: class {} }));

import { AuthzErrorCode } from '@quaxly/shared';
import type { PermissionService } from './permission.service';
import { PermissionsGuard } from './permissions.guard';

function context(user: unknown): ExecutionContext {
  return {
    getType: () => 'http',
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as ExecutionContext;
}

function setup(required: string[] | undefined, allowed = false) {
  const reflector = {
    getAllAndOverride: jest.fn(() => required),
  } as unknown as Reflector;
  const permissions = {
    assert: jest.fn(async () => {
      if (!allowed) throw new ForbiddenException({ code: 'PERMISSION_DENIED' });
    }),
  };
  const guard = new PermissionsGuard(
    reflector,
    permissions as unknown as PermissionService,
  );
  return { guard, permissions };
}

const member = { id: 'u1', isSuperadmin: false };

describe('PermissionsGuard', () => {
  it('lets routes without @RequirePermission through', async () => {
    const { guard, permissions } = setup(undefined);
    await expect(guard.canActivate(context(member))).resolves.toBe(true);
    expect(permissions.assert).not.toHaveBeenCalled();
  });

  it('lets superadmins through without looking anything up', async () => {
    const { guard, permissions } = setup(['roles.manage']);
    await expect(
      guard.canActivate(context({ id: 'sa', isSuperadmin: true })),
    ).resolves.toBe(true);
    expect(permissions.assert).not.toHaveBeenCalled();
  });

  it('checks the required permissions for everyone else', async () => {
    const { guard, permissions } = setup(['roles.manage'], true);
    await expect(guard.canActivate(context(member))).resolves.toBe(true);
    expect(permissions.assert).toHaveBeenCalledWith(member, 'roles.manage');
  });

  it('rejects users without the permission with 403', async () => {
    const { guard } = setup(['roles.manage'], false);
    await expect(guard.canActivate(context(member))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('denies a protected route that has no user (misconfigured @Public)', async () => {
    const { guard } = setup(['roles.manage']);
    const err = await guard.canActivate(context(undefined)).catch((e) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect(err.getResponse()).toMatchObject({
      statusCode: 403,
      code: AuthzErrorCode.PermissionDenied,
    });
  });
});
