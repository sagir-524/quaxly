import * as z from 'zod/mini';
import {
  emailSchema,
  named,
  newPasswordSchema,
} from '../common/common.schemas';
import { permissionSchema, roleRefSchema } from '../roles/roles.schemas';

/** POST /api/auth/login */
export const loginRequestSchema = named(
  z.object({
    email: emailSchema,
    password: z
      .string()
      .check(
        z.minLength(1, { error: 'Enter your password.', abort: true }),
        z.maxLength(256, 'Use at most 256 characters.'),
      ),
  }),
  'LoginRequest',
);
export type LoginRequest = z.input<typeof loginRequestSchema>;

/**
 * The user as returned by login, refresh, me and invitation accept. Carries the
 * user's active roles and effective permissions, so the client needs no extra request
 * to decide what to show. Superadmins get every permission and no roles.
 */
export const userSchema = named(
  z.object({
    id: z.uuid(),
    email: z.email(),
    name: z.string(),
    isSuperadmin: z.boolean(),
    avatarUrl: z.nullable(z.url()),
    roles: z.array(roleRefSchema),
    permissions: z.array(permissionSchema),
  }),
  'User',
);
export type User = z.infer<typeof userSchema>;

/** A short reference to a user, embedded in other resources. */
export const userRefSchema = named(
  z.object({ id: z.uuid(), name: z.string(), email: z.email() }),
  'UserRef',
);
export type UserRef = z.infer<typeof userRefSchema>;

const passwordResetTokenSchema = z
  .string()
  .check(z.minLength(20), z.maxLength(128));

/** POST /api/auth/forgot-password */
export const forgotPasswordRequestSchema = named(
  z.object({ email: emailSchema }),
  'ForgotPasswordRequest',
);
export type ForgotPasswordRequest = z.input<typeof forgotPasswordRequestSchema>;

/** POST /api/auth/reset-password/verify */
export const verifyPasswordResetRequestSchema = named(
  z.object({ token: passwordResetTokenSchema }),
  'VerifyPasswordResetRequest',
);
export type VerifyPasswordResetRequest = z.input<
  typeof verifyPasswordResetRequestSchema
>;

/** POST /api/auth/reset-password */
export const resetPasswordRequestSchema = named(
  z.object({ token: passwordResetTokenSchema, password: newPasswordSchema }),
  'ResetPasswordRequest',
);
export type ResetPasswordRequest = z.input<typeof resetPasswordRequestSchema>;
