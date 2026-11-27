import * as z from 'zod/mini';
import {
  isoDateTimeSchema,
  listQueryShape,
  named,
  paginatedSchema,
} from '../common/common.schemas';
import { roleRefSchema } from '../roles/roles.schemas';

export const userStatusSchema = z.enum(['active', 'disabled']);
export type UserStatus = z.infer<typeof userStatusSchema>;

/** A user as the user-management pages see them. */
export const adminUserSchema = named(
  z.object({
    id: z.uuid(),
    email: z.email(),
    name: z.string(),
    avatarUrl: z.nullable(z.url()),
    isSuperadmin: z.boolean(),
    status: userStatusSchema,
    /** Assigned roles, including deactivated ones (they grant nothing while deactivated). */
    roles: z.array(roleRefSchema),
    lastLoginAt: z.nullable(isoDateTimeSchema),
    createdAt: isoDateTimeSchema,
  }),
  'AdminUser',
);
export type AdminUser = z.infer<typeof adminUserSchema>;

export const USER_SORT_COLUMNS = [
  'name',
  'email',
  'createdAt',
  'lastLoginAt',
] as const;
export type UserSortColumn = (typeof USER_SORT_COLUMNS)[number];

/** GET /api/users */
export const listUsersQuerySchema = named(
  z.object({
    ...listQueryShape(USER_SORT_COLUMNS, 'name'),
    status: z.optional(userStatusSchema),
    roleId: z.optional(z.uuid()),
  }),
  'ListUsersQuery',
);
export type ListUsersQuery = z.input<typeof listUsersQuerySchema>;

export const adminUserListSchema = paginatedSchema(
  adminUserSchema,
  'AdminUserList',
);
export type AdminUserList = z.infer<typeof adminUserListSchema>;

/** PATCH /api/users/:id/status */
export const updateUserStatusRequestSchema = named(
  z.object({ active: z.boolean() }),
  'UpdateUserStatusRequest',
);
export type UpdateUserStatusRequest = z.input<
  typeof updateUserStatusRequestSchema
>;

/** PUT /api/users/:id/roles: replaces the user's roles. */
export const setUserRolesRequestSchema = named(
  z.object({ roleIds: z.array(z.uuid()) }),
  'SetUserRolesRequest',
);
export type SetUserRolesRequest = z.input<typeof setUserRolesRequestSchema>;
