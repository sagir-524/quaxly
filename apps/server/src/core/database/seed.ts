/**
 * Seeds the database. Idempotent — safe to run repeatedly.
 *   npm run db:seed        (= nx run server:db-seed, cwd apps/server)
 *
 * Creates the initial superadmin from SEED_SUPERADMIN_EMAIL / SEED_SUPERADMIN_NAME /
 * SEED_SUPERADMIN_PASSWORD. Every other user joins via invitation.
 */
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { z } from 'zod';
import { hashPassword } from '../crypto';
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
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
