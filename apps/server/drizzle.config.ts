import { defineConfig } from 'drizzle-kit';

// drizzle-kit runs with cwd = apps/server (see the db-* targets in project.json).
// Load .env if present; in Docker/CI the variables come from the environment.
try {
  process.loadEnvFile('.env');
} catch {
  // no .env file
}

const url = process.env.DATABASE_URL;
if (!url) {
  throw new Error(
    'DATABASE_URL is not set (copy apps/server/.env.example to apps/server/.env)',
  );
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/core/database/schema',
  out: './drizzle',
  casing: 'snake_case',
  dbCredentials: { url },
  strict: true,
  verbose: true,
});
