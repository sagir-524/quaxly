import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';
import { invitations } from './invitations';
import { users } from './users';

/**
 * Mirror of the permission catalogue in `@quaxly/shared` (synced on server startup).
 * Exists so `role_permissions` can reference permissions with a real FK: when a
 * permission is removed from the catalogue, its row is deleted and the cascade
 * cleans up every role that had it.
 */
export const permissions = pgTable('permissions', {
  id: id(),
  /** Catalogue key, e.g. `users.manage`. */
  key: text().notNull().unique(),
  group: text().notNull(),
  label: text().notNull(),
  description: text().notNull(),
  ...timestamps,
});

export const roles = pgTable(
  'roles',
  {
    id: id(),
    name: text().notNull(),
    description: text(),
    /** Created by the seed: editable, but can't be deleted. */
    isSystem: boolean().notNull().default(false),
    /** While set, the role grants nothing (its assignments are kept). */
    deactivatedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex('roles_name_unique').on(sql`lower(${t.name})`)],
);

/** A role's permissions, always stored expanded (with everything they require). */
export const rolePermissions = pgTable(
  'role_permissions',
  {
    id: id(),
    roleId: uuid()
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    permissionId: uuid()
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade' }),
  },
  (t) => [
    uniqueIndex('role_permissions_unique').on(t.roleId, t.permissionId),
    index('role_permissions_permission_idx').on(t.permissionId),
  ],
);

export const userRoles = pgTable(
  'user_roles',
  {
    id: id(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleId: uuid()
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    /** Who assigned it (the inviter, for roles that came with an invitation). Null once that user is deleted. */
    grantedById: uuid().references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('user_roles_unique').on(t.userId, t.roleId),
    index('user_roles_role_idx').on(t.roleId),
  ],
);

/** Roles an invitee gets when they accept; copied into `user_roles` on accept. */
export const invitationRoles = pgTable(
  'invitation_roles',
  {
    id: id(),
    invitationId: uuid()
      .notNull()
      .references(() => invitations.id, { onDelete: 'cascade' }),
    roleId: uuid()
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
  },
  (t) => [
    uniqueIndex('invitation_roles_unique').on(t.invitationId, t.roleId),
    index('invitation_roles_role_idx').on(t.roleId),
  ],
);

export const permissionsRelations = relations(permissions, ({ many }) => ({
  roles: many(rolePermissions),
}));

export const rolesRelations = relations(roles, ({ many }) => ({
  permissions: many(rolePermissions),
  users: many(userRoles),
  invitations: many(invitationRoles),
}));

export const rolePermissionsRelations = relations(
  rolePermissions,
  ({ one }) => ({
    role: one(roles, {
      fields: [rolePermissions.roleId],
      references: [roles.id],
    }),
    permission: one(permissions, {
      fields: [rolePermissions.permissionId],
      references: [permissions.id],
    }),
  }),
);

export const userRolesRelations = relations(userRoles, ({ one }) => ({
  user: one(users, {
    fields: [userRoles.userId],
    references: [users.id],
    relationName: 'userRoles',
  }),
  role: one(roles, { fields: [userRoles.roleId], references: [roles.id] }),
}));

export const invitationRolesRelations = relations(
  invitationRoles,
  ({ one }) => ({
    invitation: one(invitations, {
      fields: [invitationRoles.invitationId],
      references: [invitations.id],
    }),
    role: one(roles, {
      fields: [invitationRoles.roleId],
      references: [roles.id],
    }),
  }),
);

export type RoleRow = typeof roles.$inferSelect;
