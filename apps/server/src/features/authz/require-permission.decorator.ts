import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import type { Permission } from '@quaxly/shared';

export const REQUIRED_PERMISSIONS = 'authz:requiredPermissions';

/**
 * The signed-in user needs every listed permission (superadmins always pass).
 * Checked by the global PermissionsGuard, before body validation, so a caller
 * without access gets 403, never 400. Use on a handler or a whole controller
 * (the handler's list replaces the controller's).
 */
export const RequirePermission = (
  ...permissions: [Permission, ...Permission[]]
) =>
  applyDecorators(
    SetMetadata(REQUIRED_PERMISSIONS, permissions),
    ApiForbiddenResponse({
      description: `Missing permission (code PERMISSION_DENIED). Requires: ${permissions.join(', ')}`,
    }),
  );
