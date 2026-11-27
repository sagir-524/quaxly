// Barrel for all Drizzle table definitions (one file per table for new tables).
// drizzle-kit reads this folder to generate SQL migrations into apps/server/drizzle/.
// Primary keys: always `id()` from ./_columns (UUIDv7) — see .claude/rules/database.md.
export * from './users';
export * from './invitations';
export * from './notifications';
export * from './addresses';
export * from './profiles';
export * from './roles';
export * from './warehouses';
export * from './brands';
export * from './suppliers';
export * from './categories';
export * from './products';
export * from './stock-levels';
export * from './stock-movements';
export * from './stock-transfers';
export * from './stock-transfer-items';
export * from './stock-transfer-events';
