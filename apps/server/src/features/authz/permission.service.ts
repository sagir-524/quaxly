import { Injectable, Logger } from '@nestjs/common';
import {
  AuthzErrorCode,
  isPermission,
  type Permission,
  PERMISSION_KEYS,
  type RoleRef,
} from '@quaxly/shared';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type Redis from 'ioredis';
import { Database, InjectDb } from '../../core/database';
import {
  permissions,
  rolePermissions,
  roles,
  userRoles,
  users,
} from '../../core/database/schema';
import { InjectRedis } from '../../core/redis';
import { forbidden } from './authz.errors';

/** The identity a check needs (`AuthUser` satisfies it). */
export interface AccessSubject {
  id: string;
  isSuperadmin: boolean;
}

/** A user's active roles and the union of their permissions. */
export interface UserAccess {
  roles: RoleRef[];
  permissions: Permission[];
}

const CACHE_TTL_SECONDS = 600;
const cacheKey = (userId: string) => `authz:access:${userId}`;

/** Superadmins: every permission, no lookup. */
const SUPERADMIN_ACCESS: UserAccess = {
  roles: [],
  permissions: PERMISSION_KEYS,
};

/**
 * Answers "may this user do X?". Superadmins (the `sa` flag of the access token)
 * always may, without touching the database or Redis. Everyone else gets the
 * permissions of their *active* roles, cached in Redis and invalidated whenever
 * their roles, a role's permissions or a role's status change.
 */
@Injectable()
export class PermissionService {
  private readonly logger = new Logger(PermissionService.name);

  constructor(
    @InjectDb() private readonly db: Database,
    @InjectRedis() private readonly redis: Redis,
  ) {}

  async getAccess(subject: AccessSubject): Promise<UserAccess> {
    if (subject.isSuperadmin) return SUPERADMIN_ACCESS;

    const cached = await this.readCache(subject.id);
    if (cached) return cached;

    const access = await this.load(subject.id);
    await this.redis.set(
      cacheKey(subject.id),
      JSON.stringify(access),
      'EX',
      CACHE_TTL_SECONDS,
    );
    return access;
  }

  async can(
    subject: AccessSubject,
    ...required: Permission[]
  ): Promise<boolean> {
    if (subject.isSuperadmin) return true;
    const { permissions: held } = await this.getAccess(subject);
    return required.every((p) => held.includes(p));
  }

  /** Throws 403 `PERMISSION_DENIED` unless the user holds every permission. */
  async assert(
    subject: AccessSubject,
    ...required: Permission[]
  ): Promise<void> {
    if (!(await this.can(subject, ...required))) {
      throw forbidden(AuthzErrorCode.PermissionDenied);
    }
  }

  /** Forgets cached permissions. Call after the transaction that changed them commits. */
  async invalidateUsers(userIds: readonly string[]): Promise<void> {
    if (!userIds.length) return;
    await this.redis.del(...userIds.map(cacheKey));
  }

  /** Forgets the cached permissions of everyone holding the role; returns their ids. */
  async invalidateRole(roleId: string): Promise<string[]> {
    const holders = await this.db
      .select({ userId: userRoles.userId })
      .from(userRoles)
      .where(eq(userRoles.roleId, roleId));
    const ids = holders.map((h) => h.userId);
    await this.invalidateUsers(ids);
    return ids;
  }

  private async readCache(userId: string): Promise<UserAccess | null> {
    const raw = await this.redis.get(cacheKey(userId));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserAccess;
    } catch {
      this.logger.warn({ userId }, 'Unreadable permission cache entry');
      return null;
    }
  }

  /** Active roles of an active user, with their permissions. */
  private async load(userId: string): Promise<UserAccess> {
    const rows = await this.db
      .select({
        roleId: roles.id,
        roleName: roles.name,
        permission: permissions.key,
      })
      .from(userRoles)
      .innerJoin(users, eq(users.id, userRoles.userId))
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .leftJoin(rolePermissions, eq(rolePermissions.roleId, roles.id))
      .leftJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
      .where(
        and(
          eq(userRoles.userId, userId),
          isNull(users.deactivatedAt),
          isNull(roles.deactivatedAt),
        ),
      )
      .orderBy(asc(roles.name));

    const roleMap = new Map<string, RoleRef>();
    const held = new Set<Permission>();
    for (const row of rows) {
      roleMap.set(row.roleId, { id: row.roleId, name: row.roleName });
      if (row.permission && isPermission(row.permission)) {
        held.add(row.permission);
      }
    }
    return {
      roles: [...roleMap.values()],
      permissions: PERMISSION_KEYS.filter((p) => held.has(p)),
    };
  }
}
