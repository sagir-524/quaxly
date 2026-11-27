import {
  forgotPasswordRequestSchema,
  loginRequestSchema,
  resetPasswordRequestSchema,
  type User,
  userSchema,
  verifyPasswordResetRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class LoginDto extends createZodDto(loginRequestSchema) {}
export class UserDto extends createZodDto(userSchema) {}
export class ForgotPasswordDto extends createZodDto(
  forgotPasswordRequestSchema,
) {}
export class VerifyPasswordResetDto extends createZodDto(
  verifyPasswordResetRequestSchema,
) {}
export class ResetPasswordDto extends createZodDto(
  resetPasswordRequestSchema,
) {}

/** Picks the public fields of a user row and adds their roles and permissions. */
export function toUserDto(
  user: Pick<User, 'id' | 'email' | 'name' | 'isSuperadmin' | 'avatarUrl'>,
  access: Pick<User, 'roles' | 'permissions'>,
): User {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isSuperadmin: user.isSuperadmin,
    avatarUrl: user.avatarUrl,
    roles: access.roles,
    permissions: access.permissions,
  };
}
