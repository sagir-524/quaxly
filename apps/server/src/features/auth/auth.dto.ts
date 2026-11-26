import { loginRequestSchema, type User, userSchema } from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class LoginDto extends createZodDto(loginRequestSchema) {}
export class UserDto extends createZodDto(userSchema) {}

/** Picks the public fields of a user row. */
export function toUserDto(user: User): User {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isSuperadmin: user.isSuperadmin,
  };
}
