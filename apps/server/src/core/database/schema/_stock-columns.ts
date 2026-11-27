import { sql } from 'drizzle-orm';
import { numeric } from 'drizzle-orm/pg-core';

/** Stock quantity: exact decimal, read and written as a string ("12.500"). */
export const quantity = () => numeric({ precision: 14, scale: 3 });

/** `'a', 'b', 'c'` for an `in (...)` check. */
export const sqlList = (values: readonly string[]) =>
  sql.raw(values.map((v) => `'${v}'`).join(', '));
