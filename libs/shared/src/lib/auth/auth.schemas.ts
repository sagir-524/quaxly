import { z } from 'zod';
import { emailSchema } from '../common/common.schemas';

/** POST /api/auth/login */
export const loginRequestSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1).max(256),
  })
  .meta({ id: 'LoginRequest' });
export type LoginRequest = z.input<typeof loginRequestSchema>;

/** The user as returned by login, refresh, me and invitation accept. */
export const userSchema = z
  .object({
    id: z.uuid(),
    email: z.email(),
    name: z.string(),
    isSuperadmin: z.boolean(),
  })
  .meta({ id: 'User' });
export type User = z.infer<typeof userSchema>;

/** A short reference to a user, embedded in other resources. */
export const userRefSchema = z
  .object({ id: z.uuid(), name: z.string(), email: z.email() })
  .meta({ id: 'UserRef' });
export type UserRef = z.infer<typeof userRefSchema>;
