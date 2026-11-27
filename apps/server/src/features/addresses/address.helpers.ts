import type { Address as AddressInput, AddressResponse } from '@quaxly/shared';
import { eq } from 'drizzle-orm';
import type { DbExecutor } from '../../core/database';
import { type Address, addresses } from '../../core/database/schema';

/**
 * Addresses are owned by one record (profile, warehouse, supplier). Owners write
 * them through these helpers, inside the transaction that writes the owner.
 */

export function toAddressResponse(row: Address): AddressResponse {
  return {
    label: row.label,
    line1: row.line1,
    line2: row.line2,
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    country: row.country,
  };
}

function toValues(input: AddressInput) {
  return {
    label: input.label ?? null,
    line1: input.line1,
    line2: input.line2 ?? null,
    city: input.city,
    state: input.state ?? null,
    postalCode: input.postalCode ?? null,
    country: input.country,
  };
}

/** Inserts an address and returns its id. */
export async function insertAddress(
  executor: DbExecutor,
  input: AddressInput,
): Promise<string> {
  const [row] = await executor
    .insert(addresses)
    .values(toValues(input))
    .returning({ id: addresses.id });
  return row.id;
}

export async function updateAddress(
  executor: DbExecutor,
  id: string,
  input: AddressInput,
): Promise<void> {
  await executor
    .update(addresses)
    .set(toValues(input))
    .where(eq(addresses.id, id));
}

/** Updates the address when there is one, otherwise inserts it. Returns its id. */
export async function upsertAddress(
  executor: DbExecutor,
  id: string | null,
  input: AddressInput,
): Promise<string> {
  if (!id) return insertAddress(executor, input);
  await updateAddress(executor, id, input);
  return id;
}

export async function deleteAddress(
  executor: DbExecutor,
  id: string,
): Promise<void> {
  await executor.delete(addresses).where(eq(addresses.id, id));
}
