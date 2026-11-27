import * as z from 'zod/mini';
import { PERMISSION_KEYS, type Permission } from '../authz/permissions';
import {
  isoDateTimeSchema,
  listQueryShape,
  named,
  optionalText,
  paginatedSchema,
  requiredText,
} from '../common/common.schemas';

export const ROLE_NAME_MAX_LENGTH = 50;
export const ROLE_DESCRIPTION_MAX_LENGTH = 200;

export const permissionSchema = z.enum(
  PERMISSION_KEYS as [Permission, ...Permission[]],
);

/** A short reference to a role, embedded in users and invitations. */
export const roleRefSchema = named(
  z.object({ id: z.uuid(), name: z.string() }),
  'RoleRef',
);
export type RoleRef = z.infer<typeof roleRefSchema>;

export const roleStatusSchema = z.enum(['active', 'deactivated']);
export type RoleStatus = z.infer<typeof roleStatusSchema>;

export const roleSchema = named(
  z.object({
    id: z.uuid(),
    name: z.string(),
    description: z.nullable(z.string()),
    /** Created by the seed; can be edited but not deleted. */
    isSystem: z.boolean(),
    status: roleStatusSchema,
    /** Expanded: always includes what the permissions require. */
    permissions: z.array(permissionSchema),
    /** Users holding the role. */
    userCount: z.number().check(z.int(), z.nonnegative()),
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  }),
  'Role',
);
export type Role = z.infer<typeof roleSchema>;

export const ROLE_SORT_COLUMNS = ['name', 'createdAt', 'userCount'] as const;
export type RoleSortColumn = (typeof ROLE_SORT_COLUMNS)[number];

/** GET /api/roles */
export const listRolesQuerySchema = named(
  z.object({
    ...listQueryShape(ROLE_SORT_COLUMNS, 'name'),
    status: z.optional(roleStatusSchema),
  }),
  'ListRolesQuery',
);
export type ListRolesQuery = z.input<typeof listRolesQuerySchema>;

export const roleListSchema = paginatedSchema(roleSchema, 'RoleList');
export type RoleList = z.infer<typeof roleListSchema>;

/** POST /api/roles and PATCH /api/roles/:id (full replacement). */
export const saveRoleRequestSchema = named(
  z.object({
    name: requiredText('Enter a role name.', ROLE_NAME_MAX_LENGTH),
    description: z.optional(optionalText(ROLE_DESCRIPTION_MAX_LENGTH)),
    permissions: z
      .array(permissionSchema)
      .check(z.minLength(1, 'Select at least one permission.')),
  }),
  'SaveRoleRequest',
);
export type SaveRoleRequest = z.input<typeof saveRoleRequestSchema>;

/** PATCH /api/roles/:id/status */
export const updateRoleStatusRequestSchema = named(
  z.object({ active: z.boolean() }),
  'UpdateRoleStatusRequest',
);
export type UpdateRoleStatusRequest = z.input<
  typeof updateRoleStatusRequestSchema
>;

/** GET /api/roles/permissions: the catalogue, for API clients. */
export const permissionInfoSchema = named(
  z.object({
    key: permissionSchema,
    group: z.string(),
    label: z.string(),
    description: z.string(),
    requires: z.array(permissionSchema),
  }),
  'PermissionInfo',
);
export type PermissionInfo = z.infer<typeof permissionInfoSchema>;

export const permissionCatalogueSchema = named(
  z.array(permissionInfoSchema),
  'PermissionCatalogue',
);
