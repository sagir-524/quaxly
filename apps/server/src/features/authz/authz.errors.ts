import { ForbiddenException } from '@nestjs/common';
import { type ApiErrorResponse, AuthzErrorCode } from '@quaxly/shared';

const MESSAGES: Record<AuthzErrorCode, string> = {
  [AuthzErrorCode.PermissionDenied]:
    'You do not have permission to perform this action',
  [AuthzErrorCode.CannotModifySelf]: 'You cannot do this to your own account',
  [AuthzErrorCode.CannotModifySuperadmin]:
    'Superadmin accounts cannot be changed',
};

/**
 * A 403 with a machine-readable `code`. The body never names the missing permission,
 * so callers can't probe which permissions exist.
 */
export function forbidden(
  code: AuthzErrorCode,
  message = MESSAGES[code],
): ForbiddenException {
  const body: ApiErrorResponse = {
    statusCode: 403,
    error: 'Forbidden',
    message,
    code,
  };
  return new ForbiddenException(body);
}
