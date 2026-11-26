import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const emailSchema = z.email().trim().toLowerCase().max(254);

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(256),
  })
  .meta({ id: 'LoginRequest' });

export class LoginDto extends createZodDto(loginSchema) {}

export const userSchema = z
  .object({
    id: z.uuid(),
    email: z.email(),
    name: z.string(),
    isSuperadmin: z.boolean(),
  })
  .meta({ id: 'User' });

export class UserDto extends createZodDto(userSchema) {}

/** Picks the public fields of a user row. */
export function toUserDto(user: {
  id: string;
  email: string;
  name: string;
  isSuperadmin: boolean;
}): UserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    isSuperadmin: user.isSuperadmin,
  };
}
