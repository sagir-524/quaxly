/**
 * Seeds the database. Idempotent — safe to run repeatedly.
 *   npm run db:seed        (= nx run server:db-seed, cwd apps/server)
 *
 * - Creates the initial superadmin from SEED_SUPERADMIN_EMAIL / SEED_SUPERADMIN_NAME /
 *   SEED_SUPERADMIN_PASSWORD. Every other user joins via invitation.
 * - Syncs the permission catalogue (the server also does this on startup) and makes
 *   sure the system roles exist with their permissions.
 * - Adds dummy warehouses, brands, suppliers and products (skipping names that already exist).
 */
import { type Permission, PERMISSION_KEYS, PERMISSIONS } from '@quaxly/shared';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { z } from 'zod';
import { hashPassword } from '../crypto';
import { syncPermissionCatalogue } from './permission-catalogue';
import { seedDemoData } from './seed-demo-data';
import * as schema from './schema';

try {
  process.loadEnvFile('.env');
} catch {
  // no .env file: variables come from the environment
}

const env = z
  .object({
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    SEED_SUPERADMIN_EMAIL: z.email().toLowerCase(),
    SEED_SUPERADMIN_NAME: z.string().trim().min(1).default('Super Admin'),
    SEED_SUPERADMIN_PASSWORD: z.string().min(12),
  })
  .parse(process.env);

/** Roles the seed keeps in place. Permissions are stored expanded. */
const SYSTEM_ROLES = [
  {
    name: 'User Admin',
    description: 'Manages users, invitations and roles.',
    permissions: [
      'users.view',
      'users.manage',
      'invitations.view',
      'invitations.manage',
      'roles.view',
      'roles.manage',
    ] satisfies Permission[],
  },
];

async function main() {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const db = drizzle({ client: pool, schema, casing: 'snake_case' });

  try {
    const [created] = await db
      .insert(schema.users)
      .values({
        email: env.SEED_SUPERADMIN_EMAIL,
        name: env.SEED_SUPERADMIN_NAME,
        passwordHash: await hashPassword(env.SEED_SUPERADMIN_PASSWORD),
        isSuperadmin: true,
      })
      .onConflictDoNothing()
      .returning({ id: schema.users.id });

    console.log(
      created
        ? `Created superadmin ${env.SEED_SUPERADMIN_EMAIL} (${created.id})`
        : `Superadmin ${env.SEED_SUPERADMIN_EMAIL} already exists — skipped`,
    );

    const { removedKeys } = await syncPermissionCatalogue(
      db,
      PERMISSION_KEYS.map((key) => ({ key, ...PERMISSIONS[key] })),
    );
    console.log(
      `Permission catalogue synced (${PERMISSION_KEYS.length} permissions${
        removedKeys.length ? `, removed: ${removedKeys.join(', ')}` : ''
      })`,
    );

    for (const role of SYSTEM_ROLES) {
      await db.transaction(async (tx) => {
        await tx
          .insert(schema.roles)
          .values({
            name: role.name,
            description: role.description,
            isSystem: true,
          })
          .onConflictDoNothing();
        const [row] = await tx
          .select({ id: schema.roles.id })
          .from(schema.roles)
          .where(sql`lower(${schema.roles.name}) = ${role.name.toLowerCase()}`);
        const perms = await tx
          .select({ id: schema.permissions.id })
          .from(schema.permissions)
          .where(inArray(schema.permissions.key, role.permissions));
        // Adds permissions the role is missing; never removes any an admin added.
        await tx
          .insert(schema.rolePermissions)
          .values(perms.map((p) => ({ roleId: row.id, permissionId: p.id })))
          .onConflictDoNothing();
        await tx
          .update(schema.roles)
          .set({ isSystem: true })
          .where(
            and(eq(schema.roles.id, row.id), eq(schema.roles.isSystem, false)),
          );
      });
      console.log(`System role "${role.name}" ensured`);
    }

    await seedDemoData(db);
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
