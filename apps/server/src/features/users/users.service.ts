import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import {
  type AdminUser,
  type AdminUserList,
  AuthzErrorCode,
  RealtimeEvent,
  type RoleRef,
  type UserSortColumn,
} from '@quaxly/shared';
import {
  type AnyColumn,
  and,
  asc,
  count,
  eq,
  exists,
  ilike,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import {
  Database,
  InjectDb,
  likePattern,
  orderBy,
  pageOffset,
} from '../../core/database';
import { roles, type User, userRoles, users } from '../../core/database/schema';
import { type AuthUser, TokenService } from '../auth';
import { forbidden, PermissionService } from '../authz';
import { RealtimeService } from '../realtime';
import { RolesService } from '../roles';
import type { ListUsersQueryDto } from './users.dto';

/**
 * User management: list users, enable/disable them and set their roles.
 * Superadmins can't be changed here, and nobody can disable themselves or change
 * their own roles (so an admin can't lock themselves out by accident).
 */
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly permissions: PermissionService,
    private readonly tokens: TokenService,
    private readonly realtime: RealtimeService,
    private readonly rolesService: RolesService,
  ) {}

  async list(query: ListUsersQueryDto): Promise<AdminUserList> {
    const where = and(
      query.q
        ? or(
            ilike(users.name, likePattern(query.q)),
            ilike(users.email, likePattern(query.q)),
          )
        : undefined,
      query.status === 'active'
        ? isNull(users.deactivatedAt)
        : query.status === 'disabled'
          ? isNotNull(users.deactivatedAt)
          : undefined,
      query.roleId
        ? exists(
            this.db
              .select({ one: sql`1` })
              .from(userRoles)
              .where(
                and(
                  eq(userRoles.userId, users.id),
                  eq(userRoles.roleId, query.roleId),
                ),
              ),
          )
        : undefined,
    );
    const sortColumns: Record<UserSortColumn, AnyColumn | SQL> = {
      name: sql`lower(${users.name})`,
      email: users.email,
      createdAt: users.createdAt,
      lastLoginAt: users.lastLoginAt,
    };

    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select()
        .from(users)
        .where(where)
        .orderBy(orderBy(sortColumns[query.sort], query.order), asc(users.id))
        .limit(query.pageSize)
        .offset(pageOffset(query.page, query.pageSize)),
      this.db.select({ total: count() }).from(users).where(where),
    ]);

    const rolesByUser = await this.rolesOf(rows.map((u) => u.id));
    return {
      items: rows.map((u) => toAdminUser(u, rolesByUser.get(u.id) ?? [])),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async getById(id: string): Promise<AdminUser> {
    const user = await this.findOrThrow(id);
    const rolesByUser = await this.rolesOf([id]);
    return toAdminUser(user, rolesByUser.get(id) ?? []);
  }

  /** Disabling also ends every session of the user. */
  async setStatus(
    actor: AuthUser,
    id: string,
    active: boolean,
  ): Promise<AdminUser> {
    await this.assertCanModify(actor, id);
    const [changed] = await this.db
      .update(users)
      .set({ deactivatedAt: active ? null : new Date() })
      .where(
        and(
          eq(users.id, id),
          active ? isNotNull(users.deactivatedAt) : isNull(users.deactivatedAt),
        ),
      )
      .returning({ id: users.id });

    if (changed) {
      if (!active) await this.tokens.revokeAll(id);
      await this.accessChanged([id]);
      this.logger.log(
        { userId: id, active, by: actor.id },
        active ? 'User enabled' : 'User disabled',
      );
    }
    return this.getById(id);
  }

  /** Replaces the user's roles. */
  async setRoles(
    actor: AuthUser,
    id: string,
    roleIds: readonly string[],
  ): Promise<AdminUser> {
    await this.assertCanModify(actor, id);
    const wanted = [...new Set(roleIds)];

    await this.db.transaction(async (tx) => {
      await this.rolesService.assertRolesExist(tx, wanted);
      await tx
        .delete(userRoles)
        .where(
          and(
            eq(userRoles.userId, id),
            wanted.length ? notInArray(userRoles.roleId, wanted) : undefined,
          ),
        );
      if (wanted.length) {
        await tx
          .insert(userRoles)
          .values(
            wanted.map((roleId) => ({
              userId: id,
              roleId,
              grantedById: actor.id,
            })),
          )
          .onConflictDoNothing();
      }
    });

    await this.accessChanged([id]);
    this.logger.log({ userId: id, roleIds: wanted, by: actor.id }, 'User roles set');
    return this.getById(id);
  }

  private async assertCanModify(actor: AuthUser, id: string): Promise<User> {
    const target = await this.findOrThrow(id);
    if (target.isSuperadmin) {
      throw forbidden(AuthzErrorCode.CannotModifySuperadmin);
    }
    if (target.id === actor.id) {
      throw forbidden(AuthzErrorCode.CannotModifySelf);
    }
    return target;
  }

  private async findOrThrow(id: string): Promise<User> {
    const user = await this.db.query.users.findFirst({
      where: eq(users.id, id),
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  /** Assigned roles (active or not), by user, sorted by name. */
  private async rolesOf(
    userIds: readonly string[],
  ): Promise<Map<string, RoleRef[]>> {
    const map = new Map<string, RoleRef[]>();
    if (!userIds.length) return map;
    const rows = await this.db
      .select({ userId: userRoles.userId, id: roles.id, name: roles.name })
      .from(userRoles)
      .innerJoin(roles, eq(roles.id, userRoles.roleId))
      .where(inArray(userRoles.userId, [...userIds]))
      .orderBy(asc(roles.name));
    for (const row of rows) {
      const list = map.get(row.userId) ?? [];
      list.push({ id: row.id, name: row.name });
      map.set(row.userId, list);
    }
    return map;
  }

  /** After commit: drop cached permissions and tell the user's clients. */
  private async accessChanged(userIds: string[]): Promise<void> {
    await this.permissions.invalidateUsers(userIds);
    this.realtime.emitToUsers(userIds, RealtimeEvent.PermissionsChanged, {});
  }
}

function toAdminUser(user: User, assigned: RoleRef[]): AdminUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    avatarUrl: user.avatarUrl,
    isSuperadmin: user.isSuperadmin,
    status: user.deactivatedAt ? 'disabled' : 'active',
    roles: assigned,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}
