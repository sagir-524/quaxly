// @quaxly/shared — the API contract shared by the server and the client.
// Zod schemas (runtime validation) + their inferred TypeScript types.
// Must stay platform-neutral: no Node, Angular or NestJS imports here.
export * from './lib/common/common.schemas';
export * from './lib/authz/permissions';
export * from './lib/roles/roles.schemas';
export * from './lib/users/users.schemas';
export * from './lib/auth/auth.schemas';
export * from './lib/invitations/invitations.schemas';
export * from './lib/notifications/notifications.schemas';
export * from './lib/addresses/addresses.schemas';
export * from './lib/profile/profile.schemas';
export * from './lib/warehouses/warehouses.schemas';
export * from './lib/brands/brands.schemas';
export * from './lib/suppliers/suppliers.schemas';
export * from './lib/categories/categories.schemas';
export * from './lib/products/products.schemas';
export * from './lib/stock/stock-quantity.schemas';
export * from './lib/stock/stock-levels.schemas';
export * from './lib/stock/stock-movements.schemas';
export * from './lib/stock/stock-transfers.schemas';
export * from './lib/health/health.schemas';
