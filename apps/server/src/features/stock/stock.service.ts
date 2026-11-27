import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type {
  AdjustStock,
  SetReorderLevel,
  StockAvailability,
  StockLevel,
  StockList,
  StockMovement,
  StockMovementList,
  StockMovementSortColumn,
  StockSortColumn,
} from '@quaxly/shared';
import {
  type AnyColumn,
  and,
  count,
  eq,
  gte,
  ilike,
  lt,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  Database,
  type DbExecutor,
  InjectDb,
  isForeignKeyViolation,
  likePattern,
  paginate,
  sortBy,
} from '../../core/database';
import {
  brands,
  productBrands,
  products,
  type StockLevelRow,
  stockLevels,
  type StockMovementRow,
  stockMovements,
  stockTransfers,
  users,
  warehouses,
} from '../../core/database/schema';
import { StockLedgerService } from './stock-ledger.service';
import type { ListStockMovementsQueryDto, ListStockQueryDto } from './stock.dto';

/** Columns of the brand item a stock row is about (needs the item joins). */
export const itemColumns = {
  productId: productBrands.productId,
  productName: products.name,
  brandId: productBrands.brandId,
  brandName: brands.name,
  sku: productBrands.sku,
  unit: products.unit,
};

export type ItemResult = {
  productId: string;
  productName: string;
  brandId: string;
  brandName: string;
  sku: string | null;
  unit: string;
};

type LevelResult = ItemResult & { level: StockLevelRow; warehouseName: string };

const counterpartWarehouse = alias(warehouses, 'counterpart_warehouse');

type MovementResult = ItemResult & {
  movement: StockMovementRow;
  warehouseName: string;
  createdByName: string;
  transferNumber: number | null;
  counterpartWarehouseId: string | null;
  counterpartWarehouseName: string | null;
};

/** What can still be moved: on hand minus reserved. */
const available = sql`(${stockLevels.quantity} - ${stockLevels.reserved})`;

/** WHERE for an availability filter (must match `availabilityOf`). */
function availabilityFilter(availability: StockAvailability | undefined) {
  const atOrBelowReorder = sql`${available} <= ${stockLevels.reorderLevel}`;
  switch (availability) {
    case 'out':
      return sql`${available} = 0`;
    case 'low':
      return and(sql`${available} > 0`, atOrBelowReorder);
    case 'in':
      return and(sql`${available} > 0`, sql`not coalesce(${atOrBelowReorder}, false)`);
    default:
      return undefined;
  }
}

@Injectable()
export class StockService {
  private readonly logger = new Logger(StockService.name);

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly ledger: StockLedgerService,
  ) {}

  // ── Levels ─────────────────────────────────────────────────────────────────

  async listLevels(query: ListStockQueryDto): Promise<StockList> {
    const pattern = query.q ? likePattern(query.q) : undefined;
    const where = and(
      pattern
        ? or(
            ilike(products.name, pattern),
            ilike(brands.name, pattern),
            ilike(productBrands.sku, pattern),
            ilike(warehouses.name, pattern),
          )
        : undefined,
      query.warehouseId ? eq(stockLevels.warehouseId, query.warehouseId) : undefined,
      query.productBrandId
        ? eq(stockLevels.productBrandId, query.productBrandId)
        : undefined,
      query.productId ? eq(productBrands.productId, query.productId) : undefined,
      query.brandId ? eq(productBrands.brandId, query.brandId) : undefined,
      availabilityFilter(query.availability),
    );

    const sortColumns: Record<StockSortColumn, AnyColumn | SQL> = {
      productName: sql`lower(${products.name})`,
      brandName: sql`lower(${brands.name})`,
      warehouseName: sql`lower(${warehouses.name})`,
      quantity: stockLevels.quantity,
      available,
      updatedAt: stockLevels.updatedAt,
    };

    return paginate(
      query,
      {
        rows: (limit, offset) =>
          this.selectLevels(this.db)
            .where(where)
            .orderBy(...sortBy(sortColumns, query, stockLevels.id))
            .limit(limit)
            .offset(offset),
        total: this.db
          .select({ total: count() })
          .from(stockLevels)
          .innerJoin(warehouses, eq(warehouses.id, stockLevels.warehouseId))
          .innerJoin(productBrands, eq(productBrands.id, stockLevels.productBrandId))
          .innerJoin(products, eq(products.id, productBrands.productId))
          .innerJoin(brands, eq(brands.id, productBrands.brandId))
          .where(where),
      },
      (rows) => rows.map(toLevel),
    );
  }

  /** Sets (or clears, with null) the low-stock threshold of an item in a warehouse. */
  async setReorderLevel(input: SetReorderLevel): Promise<StockLevel> {
    try {
      await this.db
        .insert(stockLevels)
        .values({
          warehouseId: input.warehouseId,
          productBrandId: input.productBrandId,
          reorderLevel: input.reorderLevel,
        })
        .onConflictDoUpdate({
          target: [stockLevels.warehouseId, stockLevels.productBrandId],
          set: { reorderLevel: input.reorderLevel, updatedAt: new Date() },
        });
    } catch (err) {
      if (isForeignKeyViolation(err)) {
        throw new BadRequestException('Warehouse or product item not found');
      }
      throw err;
    }
    this.logger.log(
      { warehouseId: input.warehouseId, productBrandId: input.productBrandId },
      'Reorder level set',
    );
    return this.getLevel(input.warehouseId, input.productBrandId);
  }

  private async getLevel(
    warehouseId: string,
    productBrandId: string,
  ): Promise<StockLevel> {
    const [row] = await this.selectLevels(this.db).where(
      and(
        eq(stockLevels.warehouseId, warehouseId),
        eq(stockLevels.productBrandId, productBrandId),
      ),
    );
    if (!row) throw new NotFoundException('Stock level not found');
    return toLevel(row);
  }

  private selectLevels(db: DbExecutor) {
    return db
      .select({ level: stockLevels, warehouseName: warehouses.name, ...itemColumns })
      .from(stockLevels)
      .innerJoin(warehouses, eq(warehouses.id, stockLevels.warehouseId))
      .innerJoin(productBrands, eq(productBrands.id, stockLevels.productBrandId))
      .innerJoin(products, eq(products.id, productBrands.productId))
      .innerJoin(brands, eq(brands.id, productBrands.brandId));
  }

  // ── Movements ──────────────────────────────────────────────────────────────

  async listMovements(query: ListStockMovementsQueryDto): Promise<StockMovementList> {
    const where = and(
      query.warehouseId ? eq(stockMovements.warehouseId, query.warehouseId) : undefined,
      query.productBrandId
        ? eq(stockMovements.productBrandId, query.productBrandId)
        : undefined,
      query.productId ? eq(productBrands.productId, query.productId) : undefined,
      query.transferId ? eq(stockMovements.transferId, query.transferId) : undefined,
      query.type ? eq(stockMovements.type, query.type) : undefined,
      query.from ? gte(stockMovements.createdAt, new Date(query.from)) : undefined,
      query.to ? lt(stockMovements.createdAt, new Date(query.to)) : undefined,
    );

    const sortColumns: Record<StockMovementSortColumn, AnyColumn | SQL> = {
      createdAt: stockMovements.createdAt,
      quantity: stockMovements.quantity,
    };

    return paginate(
      query,
      {
        rows: (limit, offset) =>
          this.selectMovements(this.db)
            .where(where)
            .orderBy(...sortBy(sortColumns, query, stockMovements.id))
            .limit(limit)
            .offset(offset),
        total: this.db
          .select({ total: count() })
          .from(stockMovements)
          .innerJoin(productBrands, eq(productBrands.id, stockMovements.productBrandId))
          .where(where),
      },
      (rows) => rows.map(toMovement),
    );
  }

  async adjust(input: AdjustStock, userId: string): Promise<StockMovement> {
    await this.ledger.assertActive([input.warehouseId], [input.productBrandId]);
    const id = await this.db.transaction((tx) =>
      this.ledger.post(
        tx,
        {
          warehouseId: input.warehouseId,
          productBrandId: input.productBrandId,
          type: 'adjustment',
          quantity: input.quantity,
          reason: input.reason,
          note: input.note,
        },
        userId,
      ),
    );
    this.logger.log({ stockMovementId: id }, 'Stock adjusted');
    return this.getMovement(id);
  }

  private async getMovement(id: string): Promise<StockMovement> {
    const [row] = await this.selectMovements(this.db).where(eq(stockMovements.id, id));
    if (!row) throw new NotFoundException('Stock movement not found');
    return toMovement(row);
  }

  private selectMovements(db: DbExecutor) {
    return db
      .select({
        movement: stockMovements,
        warehouseName: warehouses.name,
        createdByName: users.name,
        transferNumber: stockTransfers.number,
        counterpartWarehouseId: counterpartWarehouse.id,
        counterpartWarehouseName: counterpartWarehouse.name,
        ...itemColumns,
      })
      .from(stockMovements)
      .innerJoin(warehouses, eq(warehouses.id, stockMovements.warehouseId))
      .innerJoin(productBrands, eq(productBrands.id, stockMovements.productBrandId))
      .innerJoin(products, eq(products.id, productBrands.productId))
      .innerJoin(brands, eq(brands.id, productBrands.brandId))
      .innerJoin(users, eq(users.id, stockMovements.createdById))
      .leftJoin(stockTransfers, eq(stockTransfers.id, stockMovements.transferId))
      .leftJoin(
        counterpartWarehouse,
        eq(
          counterpartWarehouse.id,
          sql`case when ${stockMovements.warehouseId} = ${stockTransfers.fromWarehouseId}
            then ${stockTransfers.toWarehouseId} else ${stockTransfers.fromWarehouseId} end`,
        ),
      );
  }
}

export function toItem(r: ItemResult, id: string) {
  return {
    id,
    productId: r.productId,
    productName: r.productName,
    brandId: r.brandId,
    brandName: r.brandName,
    sku: r.sku,
    unit: r.unit,
  };
}

/** On hand minus reserved, as a 3-decimal string like the columns. */
function availableOf(level: StockLevelRow): string {
  return (
    (Math.round(Number(level.quantity) * 1000) - Math.round(Number(level.reserved) * 1000)) /
    1000
  ).toFixed(3);
}

/** Must match `availabilityFilter`. */
function availabilityOf(level: StockLevelRow): StockAvailability {
  const free = Number(availableOf(level));
  if (free === 0) return 'out';
  if (level.reorderLevel !== null && free <= Number(level.reorderLevel)) return 'low';
  return 'in';
}

function toLevel(r: LevelResult): StockLevel {
  const level = r.level;
  return {
    id: level.id,
    warehouse: { id: level.warehouseId, name: r.warehouseName },
    productBrand: toItem(r, level.productBrandId),
    quantity: level.quantity,
    reserved: level.reserved,
    available: availableOf(level),
    reorderLevel: level.reorderLevel,
    availability: availabilityOf(level),
    updatedAt: level.updatedAt.toISOString(),
  };
}

function toMovement(r: MovementResult): StockMovement {
  const m = r.movement;
  return {
    id: m.id,
    type: m.type,
    reason: m.reason,
    quantity: m.quantity,
    balanceAfter: m.balanceAfter,
    warehouse: { id: m.warehouseId, name: r.warehouseName },
    productBrand: toItem(r, m.productBrandId),
    transfer:
      m.transferId && r.transferNumber !== null
        ? { id: m.transferId, number: r.transferNumber }
        : null,
    counterpartWarehouse:
      r.counterpartWarehouseId && r.counterpartWarehouseName
        ? { id: r.counterpartWarehouseId, name: r.counterpartWarehouseName }
        : null,
    note: m.note,
    createdBy: { id: m.createdById, name: r.createdByName },
    createdAt: m.createdAt.toISOString(),
  };
}
