import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  expandPermissions,
  isPermission,
  PERMISSION_KEYS,
  type Permission,
  RealtimeEvent,
  type Role,
  type RoleList,
  type RoleSortColumn,
  type SaveRoleRequest,
} from '@quaxly/shared';
import {
  type AnyColumn,
  and,
  asc,
  count,
  eq,
  ilike,
  inArray,
  isNotNull,
  isNull,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import {
  Database,
  type DbExecutor,
  InjectDb,
  likePattern,
  orderBy,
  pageOffset,
} from '../../core/database';
import {
  permissions,
  rolePermissions,
  type RoleRow,
  roles,
  userRoles,
} from '../../core/database/schema';
import { PermissionService } from '../authz';
import { RealtimeService } from '../realtime';
import type { ListRolesQueryDto } from './roles.dto';

const userCount = sql<number>`(select count(*)::int from ${userRoles} where ${userRoles.roleId} = ${roles.id})`;

@Injectable()
export class RolesService {
  private readonly logger = new Logger(RolesService.name);

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly permissions: PermissionService,
    private readonly realtime: RealtimeService,
  ) {}

  async list(query: ListRolesQueryDto): Promise<RoleList> {
    const where = and(
      query.q
        ? or(
            ilike(roles.name, likePattern(query.q)),
            ilike(roles.description, likePattern(query.q)),
          )
        : undefined,
      query.status === 'active'
        ? isNull(roles.deactivatedAt)
        : query.status === 'deactivated'
          ? isNotNull(roles.deactivatedAt)
          : undefined,
    );

    const sortColumns: Record<RoleSortColumn, AnyColumn | SQL> = {
      name: sql`lower(${roles.name})`,
      createdAt: roles.createdAt,
      userCount,
    };

    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select({ role: roles, userCount })
        .from(roles)
        .where(where)
        .orderBy(orderBy(sortColumns[query.sort], query.order), asc(roles.id))
        .limit(query.pageSize)
        .offset(pageOffset(query.page, query.pageSize)),
      this.db.select({ total: count() }).from(roles).where(where),
    ]);

    const permsByRole = await this.permissionsOf(rows.map((r) => r.role.id));
    return {
      items: rows.map((r) =>
        toRole(r.role, permsByRole.get(r.role.id) ?? [], r.userCount),
      ),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async getById(id: string): Promise<Role> {
    const [row] = await this.db
      .select({ role: roles, userCount })
      .from(roles)
      .where(eq(roles.id, id));
    if (!row) throw new NotFoundException('Role not found');
    const perms = await this.permissionsOf([id]);
    return toRole(row.role, perms.get(id) ?? [], row.userCount);
  }

  async create(input: SaveRoleRequest): Promise<Role> {
    const id = await this.withNameConflict(() =>
      this.db.transaction(async (tx) => {
        const [row] = await tx
          .insert(roles)
          .values({
            name: input.name,
            description: input.description ?? null,
          })
          .returning({ id: roles.id });
        await this.replacePermissions(tx, row.id, input.permissions);
        return row.id;
      }),
    );
    this.logger.log({ roleId: id }, 'Role created');
    return this.getById(id);
  }

  async update(id: string, input: SaveRoleRequest): Promise<Role> {
    await this.withNameConflict(() =>
      this.db.transaction(async (tx) => {
        const [row] = await tx
          .update(roles)
          .set({
            name: input.name,
            description: input.description ?? null,
          })
          .where(eq(roles.id, id))
          .returning({ id: roles.id });
        if (!row) throw new NotFoundException('Role not found');
        await this.replacePermissions(tx, id, input.permissions);
      }),
    );
    await this.accessChanged(id);
    this.logger.log({ roleId: id }, 'Role updated');
    return this.getById(id);
  }

  /** Deactivating takes the role's permissions away from its holders immediately. */
  async setStatus(id: string, active: boolean): Promise<Role> {
    const [row] = await this.db
      .update(roles)
      .set({ deactivatedAt: active ? null : new Date() })
      .where(
        and(
          eq(roles.id, id),
          // No-op updates (already in that state) don't bump updatedAt.
          active ? isNotNull(roles.deactivatedAt) : isNull(roles.deactivatedAt),
        ),
      )
      .returning({ id: roles.id });
    if (row) {
      await this.accessChanged(id);
      this.logger.log({ roleId: id, active }, 'Role status changed');
    }
    return this.getById(id);
  }

  /** Only roles nobody holds; system roles can't be deleted. */
  async delete(id: string): Promise<void> {
    const role = await this.getById(id);
    if (role.isSystem) {
      throw new ConflictException('System roles cannot be deleted');
    }
    if (role.userCount > 0) {
      throw new ConflictException(
        'This role is assigned to users. Remove it from them (or deactivate the role) first.',
      );
    }
    // user_roles cascades on role delete, so re-check "no holders" atomically in the
    // DELETE itself: an assignment made since the check above must not be wiped.
    const [deleted] = await this.db
      .delete(roles)
      .where(
        and(
          eq(roles.id, id),
          eq(roles.isSystem, false),
          sql`not exists (select 1 from ${userRoles} where ${userRoles.roleId} = ${roles.id})`,
        ),
      )
      .returning({ id: roles.id });
    if (!deleted) {
      throw new ConflictException(
        'This role is assigned to users. Remove it from them (or deactivate the role) first.',
      );
    }
    this.logger.log({ roleId: id }, 'Role deleted');
  }

  /** Throws 400 when any id isn't an existing role. */
  async assertRolesExist(executor: DbExecutor, ids: readonly string[]) {
    const unique = [...new Set(ids)];
    if (!unique.length) return;
    const found = await executor
      .select({ id: roles.id })
      .from(roles)
      .where(inArray(roles.id, unique));
    if (found.length !== unique.length) {
      throw new BadRequestException('One or more roles do not exist');
    }
  }

  /** Stores the role's permissions, expanded with everything they require. */
  private async replacePermissions(
    tx: DbExecutor,
    roleId: string,
    selected: readonly Permission[],
  ): Promise<void> {
    const keys = expandPermissions(selected);
    await tx.delete(rolePermissions).where(eq(rolePermissions.roleId, roleId));
    if (!keys.length) return;
    const rows = await tx
      .select({ id: permissions.id })
      .from(permissions)
      .where(inArray(permissions.key, keys));
    if (rows.length !== keys.length) {
      // The catalogue sync runs at startup, so this means a deploy is in progress.
      throw new ConflictException(
        'Permissions are being updated. Please try again in a moment.',
      );
    }
    await tx
      .insert(rolePermissions)
      .values(rows.map((p) => ({ roleId, permissionId: p.id })));
  }

  private async permissionsOf(
    roleIds: readonly string[],
  ): Promise<Map<string, Permission[]>> {
    const map = new Map<string, Permission[]>();
    if (!roleIds.length) return map;
    const rows = await this.db
      .select({ roleId: rolePermissions.roleId, key: permissions.key })
      .from(rolePermissions)
      .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
      .where(inArray(rolePermissions.roleId, [...roleIds]));
    for (const row of rows) {
      if (!isPermission(row.key)) continue;
      const list = map.get(row.roleId) ?? [];
      list.push(row.key);
      map.set(row.roleId, list);
    }
    // Catalogue order, for stable output.
    for (const [id, list] of map) {
      map.set(
        id,
        PERMISSION_KEYS.filter((k) => list.includes(k)),
      );
    }
    return map;
  }

  /** After commit: drop the holders' cached permissions and tell their clients. */
  private async accessChanged(roleId: string): Promise<void> {
    const holders = await this.permissions.invalidateRole(roleId);
    this.realtime.emitToUsers(holders, RealtimeEvent.PermissionsChanged, {});
  }

  private async withNameConflict<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw new ConflictException('A role with this name already exists');
      }
      throw err;
    }
  }
}

function toRole(row: RoleRow, perms: Permission[], users: number): Role {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    isSystem: row.isSystem,
    status: row.deactivatedAt ? 'deactivated' : 'active',
    permissions: perms,
    userCount: users,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function isUniqueViolation(err: unknown): boolean {
  const cause = (err as { cause?: { code?: string } })?.cause ?? err;
  return (cause as { code?: string })?.code === '23505';
}
