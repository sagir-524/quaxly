import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import type { StockAdjustmentReason, StockMovementType } from '@quaxly/shared';
import { and, eq, inArray, sql } from 'drizzle-orm';
import {
  Database,
  type DbExecutor,
  InjectDb,
  isCheckViolation,
} from '../../core/database';
import {
  brands,
  productBrands,
  products,
  stockLevels,
  stockMovements,
  warehouses,
} from '../../core/database/schema';

const NON_NEGATIVE = 'stock_levels_quantity_non_negative';
const RESERVED_VALID = 'stock_levels_reserved_valid';

/** One change to post to the ledger. */
export interface Posting {
  warehouseId: string;
  productBrandId: string;
  type: StockMovementType;
  /** Signed decimal string. */
  quantity: string;
  reason?: StockAdjustmentReason | null;
  transferId?: string | null;
  note?: string | null;
  /**
   * Stock out of a reservation (a received transfer's out leg): the same amount is
   * released from `reserved`, so it can take reserved stock.
   */
  fromReserved?: boolean;
}

/** One brand item at one warehouse. */
export interface LevelKey {
  warehouseId: string;
  productBrandId: string;
}

/** Orders level writes so concurrent transactions lock rows in the same order. */
export function byLevelKey(a: LevelKey, b: LevelKey): number {
  return (
    a.warehouseId.localeCompare(b.warehouseId) ||
    a.productBrandId.localeCompare(b.productBrandId)
  );
}

/**
 * The only code that changes stock levels. Every write runs inside the caller's
 * transaction and locks the level row, so concurrent moves of the same item in the
 * same warehouse run one after another. The level's CHECK constraints (never below
 * zero, reserved never more than on hand) are the guard; a violation becomes a 409.
 */
@Injectable()
export class StockLedgerService {
  constructor(@InjectDb() private readonly db: Database) {}

  /** Applies one change to the stock level and records it in the ledger. Returns the movement id. */
  async post(tx: DbExecutor, posting: Posting, userId: string): Promise<string> {
    const balanceAfter = await this.applyDelta(tx, posting);
    const [row] = await tx
      .insert(stockMovements)
      .values({
        warehouseId: posting.warehouseId,
        productBrandId: posting.productBrandId,
        type: posting.type,
        quantity: posting.quantity,
        balanceAfter,
        reason: posting.reason ?? null,
        transferId: posting.transferId ?? null,
        note: posting.note ?? null,
        createdById: userId,
      })
      .returning({ id: stockMovements.id });
    return row.id;
  }

  /**
   * Holds `quantity` of the item at the warehouse for a transfer: it stays on hand
   * but can no longer be moved by anything else. 409 when not enough is available.
   */
  async reserve(tx: DbExecutor, key: LevelKey, quantity: string): Promise<void> {
    let rows: unknown[];
    try {
      rows = await tx
        .update(stockLevels)
        .set({
          reserved: sql`${stockLevels.reserved} + ${quantity}::numeric`,
          updatedAt: new Date(),
        })
        .where(levelWhere(key))
        .returning({ id: stockLevels.id });
    } catch (err) {
      if (isCheckViolation(err, RESERVED_VALID)) {
        throw new ConflictException(await this.notEnoughStockMessage(key));
      }
      throw err;
    }
    if (!rows.length) {
      throw new ConflictException(await this.notEnoughStockMessage(key));
    }
  }

  /** Gives back a reservation made by `reserve` (a cancelled transfer). */
  async release(tx: DbExecutor, key: LevelKey, quantity: string): Promise<void> {
    const rows = await tx
      .update(stockLevels)
      .set({
        reserved: sql`${stockLevels.reserved} - ${quantity}::numeric`,
        updatedAt: new Date(),
      })
      .where(levelWhere(key))
      .returning({ id: stockLevels.id });
    // A reservation always has its level row; anything else is a bug.
    if (!rows.length) throw new Error('Released stock that was never reserved');
  }

  /**
   * Adds the posting's signed quantity to the level and returns the new on-hand amount.
   *
   * Stock in is an upsert (the first stock in creates the level). Stock out is a plain
   * UPDATE: Postgres checks constraints on an upsert's proposed new row before it
   * notices the conflict, so a negative quantity there would always fail the CHECK.
   * Going below zero, or below what's reserved, fails a CHECK; no level means none.
   */
  private async applyDelta(tx: DbExecutor, posting: Posting): Promise<string> {
    const notEnough = async () =>
      new ConflictException(await this.notEnoughStockMessage(posting));

    if (!posting.quantity.startsWith('-')) {
      const [{ balanceAfter }] = await tx
        .insert(stockLevels)
        .values({
          warehouseId: posting.warehouseId,
          productBrandId: posting.productBrandId,
          quantity: posting.quantity,
        })
        .onConflictDoUpdate({
          target: [stockLevels.warehouseId, stockLevels.productBrandId],
          set: {
            quantity: sql`${stockLevels.quantity} + excluded.quantity`,
            updatedAt: new Date(),
          },
        })
        .returning({ balanceAfter: stockLevels.quantity });
      return balanceAfter;
    }

    let rows: { balanceAfter: string }[];
    try {
      rows = await tx
        .update(stockLevels)
        .set({
          quantity: sql`${stockLevels.quantity} + ${posting.quantity}::numeric`,
          ...(posting.fromReserved && {
            reserved: sql`${stockLevels.reserved} + ${posting.quantity}::numeric`,
          }),
          updatedAt: new Date(),
        })
        .where(levelWhere(posting))
        .returning({ balanceAfter: stockLevels.quantity });
    } catch (err) {
      if (isCheckViolation(err, NON_NEGATIVE) || isCheckViolation(err, RESERVED_VALID)) {
        throw await notEnough();
      }
      throw err;
    }
    if (!rows.length) throw await notEnough();
    return rows[0].balanceAfter;
  }

  /** Read outside the (now aborted) transaction, so it shows the committed amounts. */
  async notEnoughStockMessage(key: LevelKey): Promise<string> {
    const [row] = await this.db
      .select({
        quantity: stockLevels.quantity,
        reserved: stockLevels.reserved,
        unit: products.unit,
        productName: products.name,
        brandName: brands.name,
      })
      .from(stockLevels)
      .innerJoin(productBrands, eq(productBrands.id, stockLevels.productBrandId))
      .innerJoin(products, eq(products.id, productBrands.productId))
      .innerJoin(brands, eq(brands.id, productBrands.brandId))
      .where(levelWhere(key));
    if (!row) return 'Not enough stock in this warehouse (none on hand)';
    const available = Number(row.quantity) - Number(row.reserved);
    const reserved = Number(row.reserved);
    const held = reserved > 0 ? `, ${reserved} ${row.unit} reserved` : '';
    return (
      `Not enough ${row.productName} (${row.brandName}) in this warehouse ` +
      `(available: ${round(available)} ${row.unit}${held})`
    );
  }

  /** Stock can only move for active items (of active products) in active warehouses. */
  async assertActive(warehouseIds: string[], productBrandIds: string[]): Promise<void> {
    const [found, items] = await Promise.all([
      this.db
        .select({ id: warehouses.id, deactivatedAt: warehouses.deactivatedAt })
        .from(warehouses)
        .where(inArray(warehouses.id, warehouseIds)),
      this.db
        .select({
          id: productBrands.id,
          deactivatedAt: productBrands.deactivatedAt,
          productDeactivatedAt: products.deactivatedAt,
        })
        .from(productBrands)
        .innerJoin(products, eq(products.id, productBrands.productId))
        .where(inArray(productBrands.id, productBrandIds)),
    ]);
    for (const id of warehouseIds) {
      const warehouse = found.find((w) => w.id === id);
      if (!warehouse) throw new BadRequestException('Warehouse not found');
      if (warehouse.deactivatedAt) {
        throw new BadRequestException('The warehouse is deactivated');
      }
    }
    for (const id of productBrandIds) {
      const item = items.find((i) => i.id === id);
      if (!item) throw new BadRequestException('Product item not found');
      if (item.deactivatedAt || item.productDeactivatedAt) {
        throw new BadRequestException('The product item is deactivated');
      }
    }
  }
}

function levelWhere(key: LevelKey) {
  return and(
    eq(stockLevels.warehouseId, key.warehouseId),
    eq(stockLevels.productBrandId, key.productBrandId),
  );
}

/** Up to 3 decimals, without float noise. */
function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}
