import { eq, inArray, notInArray, sql } from 'drizzle-orm';
import type { Database } from './database.types';
import { permissions, rolePermissions, userRoles } from './schema';

export interface CatalogueEntry {
  key: string;
  group: string;
  label: string;
  description: string;
}

/** Arbitrary constant: serializes catalogue syncs across server instances. */
const SYNC_LOCK_ID = 7_351_204_118;

/**
 * Makes the `permissions` table match the catalogue, in one transaction:
 * - upserts every entry by `key` (rows only change when their text changed);
 * - deletes rows whose key is no longer listed; the FK cascade removes them from
 *   every role.
 *
 * An advisory lock keeps instances starting at the same time from racing.
 * Returns the users who lost a permission (their cached permissions are stale).
 */
export async function syncPermissionCatalogue(
  db: Database,
  catalogue: readonly CatalogueEntry[],
): Promise<{ affectedUserIds: string[]; removedKeys: string[] }> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${SYNC_LOCK_ID})`);

    if (catalogue.length) {
      await tx
        .insert(permissions)
        .values(catalogue.map((e) => ({ ...e })))
        .onConflictDoUpdate({
          target: permissions.key,
          set: {
            group: sql.raw('excluded."group"'),
            label: sql.raw('excluded."label"'),
            description: sql.raw('excluded."description"'),
            updatedAt: new Date(),
          },
          setWhere: sql`(${permissions.group}, ${permissions.label}, ${permissions.description})
            is distinct from (excluded."group", excluded."label", excluded."description")`,
        });
    }

    const keys = catalogue.map((e) => e.key);
    const removed = await tx
      .select({ id: permissions.id, key: permissions.key })
      .from(permissions)
      .where(keys.length ? notInArray(permissions.key, keys) : undefined);
    if (!removed.length) return { affectedUserIds: [], removedKeys: [] };

    const removedIds = removed.map((r) => r.id);
    const affected = await tx
      .selectDistinct({ userId: userRoles.userId })
      .from(userRoles)
      .innerJoin(rolePermissions, eq(rolePermissions.roleId, userRoles.roleId))
      .where(inArray(rolePermissions.permissionId, removedIds));

    await tx.delete(permissions).where(inArray(permissions.id, removedIds));
    return {
      affectedUserIds: affected.map((a) => a.userId),
      removedKeys: removed.map((r) => r.key),
    };
  });
}
