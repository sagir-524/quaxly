import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthzErrorCode, type Permission } from '@quaxly/shared';
import type { Request } from 'express';
import { forbidden } from './authz.errors';
import { type AccessSubject, PermissionService } from './permission.service';
import { REQUIRED_PERMISSIONS } from './require-permission.decorator';

/**
 * Global guard, registered right after JwtAuthGuard (which sets `req.user`).
 * Routes without @RequirePermission only need a session. Superadmins pass before
 * any lookup. Missing permissions → 403 with code PERMISSION_DENIED.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly permissions: PermissionService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const required = this.reflector.getAllAndOverride<Permission[] | undefined>(
      REQUIRED_PERMISSIONS,
      [ctx.getHandler(), ctx.getClass()],
    );
    if (!required?.length) return true;

    const { user } = ctx
      .switchToHttp()
      .getRequest<Request & { user?: AccessSubject }>();
    // A @Public() route with @RequirePermission: nobody to check, so deny.
    if (!user) throw forbidden(AuthzErrorCode.PermissionDenied);
    if (user.isSuperadmin) return true;

    await this.permissions.assert(user, ...required);
    return true;
  }
}
