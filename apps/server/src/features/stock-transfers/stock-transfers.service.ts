import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  type ApproveStockTransfer,
  CANCELLABLE_TRANSFER_STATUSES,
  type CancelStockTransfer,
  type CreateStockTransfer,
  formatTransferNumber,
  type StockTransfer,
  type StockTransferList,
  type StockTransferSortColumn,
  type StockTransferStatus,
  type StockTransferStep,
  type StockTransferSummary,
} from '@quaxly/shared';
import {
  type AnyColumn,
  and,
  asc,
  count,
  eq,
  exists,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import {
  Database,
  type DbExecutor,
  InjectDb,
  paginate,
  sortBy,
} from '../../core/database';
import {
  brands,
  productBrands,
  products,
  type StockTransferRow,
  stockTransferEvents,
  stockTransferItems,
  stockTransfers,
  users,
  warehouses,
} from '../../core/database/schema';
import {
  byLevelKey,
  itemColumns,
  type Posting,
  StockLedgerService,
  toItem,
} from '../stock';
import type { ListStockTransfersQueryDto } from './stock-transfers.dto';

const fromWarehouse = alias(warehouses, 'from_warehouse');
const toWarehouse = alias(warehouses, 'to_warehouse');

const STATUS_LABELS: Record<StockTransferStatus, string> = {
  pending: 'pending',
  approved: 'approved',
  picked_up: 'picked up',
  delivered: 'delivered',
  received: 'received',
  cancelled: 'cancelled',
};

type SummaryResult = {
  transfer: StockTransferRow;
  fromWarehouseName: string;
  toWarehouseName: string;
  requestedByName: string;
  itemCount: number;
};

/** Extra fields saved with a status change. */
interface TransitionDetails {
  note?: string | null;
  estimatedDeliveryAt?: Date;
}

/**
 * Stock transfer requests and their workflow:
 * pending → approved → picked_up → delivered → received, or cancelled before pickup.
 *
 * Every status change goes through `transition`, which updates the status only if the
 * transfer is still in an allowed status and writes the history row in the same
 * transaction. Stock is touched on approve (reserve at the source), cancel of an
 * approved transfer (release) and receive (post the out and in legs).
 */
@Injectable()
export class StockTransfersService {
  private readonly logger = new Logger(StockTransfersService.name);

  constructor(
    @InjectDb() private readonly db: Database,
    private readonly ledger: StockLedgerService,
  ) {}

  async list(query: ListStockTransfersQueryDto): Promise<StockTransferList> {
    const where = and(
      query.q ? numberFilter(query.q) : undefined,
      query.status ? eq(stockTransfers.status, query.status) : undefined,
      query.fromWarehouseId
        ? eq(stockTransfers.fromWarehouseId, query.fromWarehouseId)
        : undefined,
      query.toWarehouseId
        ? eq(stockTransfers.toWarehouseId, query.toWarehouseId)
        : undefined,
      query.warehouseId
        ? or(
            eq(stockTransfers.fromWarehouseId, query.warehouseId),
            eq(stockTransfers.toWarehouseId, query.warehouseId),
          )
        : undefined,
      query.productBrandId
        ? exists(
            this.db
              .select({ one: sql`1` })
              .from(stockTransferItems)
              .where(
                and(
                  eq(stockTransferItems.transferId, stockTransfers.id),
                  eq(stockTransferItems.productBrandId, query.productBrandId),
                ),
              ),
          )
        : undefined,
    );

    const sortColumns: Record<StockTransferSortColumn, AnyColumn | SQL> = {
      createdAt: stockTransfers.createdAt,
      number: stockTransfers.number,
      estimatedDeliveryAt: stockTransfers.estimatedDeliveryAt,
    };

    return paginate(
      query,
      {
        rows: (limit, offset) =>
          this.selectSummaries(this.db)
            .where(where)
            .orderBy(...sortBy(sortColumns, query, stockTransfers.id))
            .limit(limit)
            .offset(offset),
        total: this.db.select({ total: count() }).from(stockTransfers).where(where),
      },
      (rows) => rows.map(toSummary),
    );
  }

  async get(id: string): Promise<StockTransfer> {
    const [summary] = await this.selectSummaries(this.db).where(
      eq(stockTransfers.id, id),
    );
    if (!summary) throw new NotFoundException('Stock transfer not found');

    const [items, events] = await Promise.all([
      this.db
        .select({ item: stockTransferItems, ...itemColumns })
        .from(stockTransferItems)
        .innerJoin(productBrands, eq(productBrands.id, stockTransferItems.productBrandId))
        .innerJoin(products, eq(products.id, productBrands.productId))
        .innerJoin(brands, eq(brands.id, productBrands.brandId))
        .where(eq(stockTransferItems.transferId, id))
        .orderBy(asc(sql`lower(${products.name})`), asc(sql`lower(${brands.name})`)),
      this.db
        .select({ event: stockTransferEvents, actorName: users.name })
        .from(stockTransferEvents)
        .innerJoin(users, eq(users.id, stockTransferEvents.actorId))
        .where(eq(stockTransferEvents.transferId, id))
        .orderBy(asc(stockTransferEvents.createdAt), asc(stockTransferEvents.id)),
    ]);

    return {
      ...toBase(summary),
      items: items.map((r) => ({
        id: r.item.id,
        productBrand: toItem(r, r.item.productBrandId),
        quantity: r.item.quantity,
      })),
      events: events.map(({ event: e, actorName }) => ({
        id: e.id,
        fromStatus: e.fromStatus,
        toStatus: e.toStatus,
        actor: { id: e.actorId, name: actorName },
        note: e.note,
        estimatedDeliveryAt: e.estimatedDeliveryAt?.toISOString() ?? null,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  }

  async create(input: CreateStockTransfer, userId: string): Promise<StockTransfer> {
    if (input.fromWarehouseId === input.toWarehouseId) {
      throw new BadRequestException('Pick a different warehouse to move to');
    }
    const itemIds = input.items.map((i) => i.productBrandId);
    if (new Set(itemIds).size !== itemIds.length) {
      throw new BadRequestException('Each item can only be in the transfer once');
    }
    await this.ledger.assertActive([input.fromWarehouseId, input.toWarehouseId], itemIds);

    const id = await this.db.transaction(async (tx) => {
      const [transfer] = await tx
        .insert(stockTransfers)
        .values({
          fromWarehouseId: input.fromWarehouseId,
          toWarehouseId: input.toWarehouseId,
          note: input.note ?? null,
          requestedById: userId,
        })
        .returning({ id: stockTransfers.id });
      await tx.insert(stockTransferItems).values(
        input.items.map((item) => ({
          transferId: transfer.id,
          productBrandId: item.productBrandId,
          quantity: item.quantity,
        })),
      );
      await this.recordEvent(tx, transfer.id, null, 'pending', userId, {
        note: input.note,
      });
      return transfer.id;
    });
    this.logger.log({ stockTransferId: id }, 'Stock transfer requested');
    return this.get(id);
  }

  /** Approves a pending transfer and reserves every item at the source (all or nothing). */
  async approve(
    id: string,
    input: ApproveStockTransfer,
    userId: string,
  ): Promise<StockTransfer> {
    const estimatedDeliveryAt = new Date(input.estimatedDeliveryAt);
    if (estimatedDeliveryAt.getTime() <= Date.now()) {
      throw new BadRequestException('The estimated delivery must be in the future');
    }
    await this.db.transaction(async (tx) => {
      const transfer = await this.lock(tx, id, ['pending']);
      const items = await this.items(tx, id);
      await this.ledger.assertActive(
        [transfer.fromWarehouseId, transfer.toWarehouseId],
        items.map((i) => i.productBrandId),
      );
      for (const item of items) {
        await this.ledger.reserve(
          tx,
          { warehouseId: transfer.fromWarehouseId, productBrandId: item.productBrandId },
          item.quantity,
        );
      }
      await this.transition(tx, id, 'pending', 'approved', userId, {
        note: input.note,
        estimatedDeliveryAt,
      });
    });
    this.logger.log({ stockTransferId: id }, 'Stock transfer approved');
    return this.get(id);
  }

  /** Cancels (or declines) a transfer before pickup, releasing any reservation. */
  async cancel(
    id: string,
    input: CancelStockTransfer,
    userId: string,
  ): Promise<StockTransfer> {
    await this.db.transaction(async (tx) => {
      const transfer = await this.lock(tx, id, CANCELLABLE_TRANSFER_STATUSES);
      if (transfer.status === 'approved') {
        for (const item of await this.items(tx, id)) {
          await this.ledger.release(
            tx,
            { warehouseId: transfer.fromWarehouseId, productBrandId: item.productBrandId },
            item.quantity,
          );
        }
      }
      await this.transition(tx, id, transfer.status, 'cancelled', userId, {
        note: input.reason,
      });
    });
    this.logger.log({ stockTransferId: id }, 'Stock transfer cancelled');
    return this.get(id);
  }

  async pickup(id: string, input: StockTransferStep, userId: string) {
    await this.db.transaction((tx) =>
      this.transition(tx, id, 'approved', 'picked_up', userId, input),
    );
    this.logger.log({ stockTransferId: id }, 'Stock transfer picked up');
    return this.get(id);
  }

  async deliver(id: string, input: StockTransferStep, userId: string) {
    await this.db.transaction((tx) =>
      this.transition(tx, id, 'picked_up', 'delivered', userId, input),
    );
    this.logger.log({ stockTransferId: id }, 'Stock transfer delivered');
    return this.get(id);
  }

  /**
   * Receives a delivered transfer: for every item, the reserved stock leaves the source
   * (a transfer_out movement) and arrives at the destination (transfer_in).
   */
  async receive(id: string, input: StockTransferStep, userId: string) {
    await this.db.transaction(async (tx) => {
      const transfer = await this.lock(tx, id, ['delivered']);
      const note = formatTransferNumber(transfer.number);
      const postings: Posting[] = (await this.items(tx, id)).flatMap((item) => [
        {
          warehouseId: transfer.fromWarehouseId,
          productBrandId: item.productBrandId,
          type: 'transfer_out' as const,
          quantity: `-${item.quantity}`,
          transferId: id,
          fromReserved: true,
          note,
        },
        {
          warehouseId: transfer.toWarehouseId,
          productBrandId: item.productBrandId,
          type: 'transfer_in' as const,
          quantity: item.quantity,
          transferId: id,
          note,
        },
      ]);
      // A fixed lock order, so concurrent transfers can't deadlock.
      for (const posting of postings.sort(byLevelKey)) {
        await this.ledger.post(tx, posting, userId);
      }
      await this.transition(tx, id, 'delivered', 'received', userId, input);
    });
    this.logger.log({ stockTransferId: id }, 'Stock transfer received');
    return this.get(id);
  }

  /**
   * Locks the transfer row for the rest of the transaction, so an approve and a
   * cancel can't interleave, and checks it's in one of the given statuses.
   */
  private async lock(
    tx: DbExecutor,
    id: string,
    allowed: readonly StockTransferStatus[],
  ): Promise<StockTransferRow> {
    const [transfer] = await tx
      .select()
      .from(stockTransfers)
      .where(eq(stockTransfers.id, id))
      .for('update');
    if (!transfer) throw new NotFoundException('Stock transfer not found');
    if (!allowed.includes(transfer.status)) throw wrongStatus(transfer.status);
    return transfer;
  }

  /** The transfer's items, in a fixed (lock) order. */
  private items(tx: DbExecutor, id: string) {
    return tx
      .select({
        productBrandId: stockTransferItems.productBrandId,
        quantity: stockTransferItems.quantity,
      })
      .from(stockTransferItems)
      .where(eq(stockTransferItems.transferId, id))
      .orderBy(asc(stockTransferItems.productBrandId));
  }

  /**
   * Moves the transfer from `from` to `to` (only if it's still in `from`) and records
   * the change in its history. 409 when someone else moved it first.
   */
  private async transition(
    tx: DbExecutor,
    id: string,
    from: StockTransferStatus,
    to: StockTransferStatus,
    actorId: string,
    details: TransitionDetails = {},
  ): Promise<void> {
    const [row] = await tx
      .update(stockTransfers)
      .set({
        status: to,
        updatedAt: new Date(),
        ...(details.estimatedDeliveryAt && {
          estimatedDeliveryAt: details.estimatedDeliveryAt,
        }),
      })
      .where(and(eq(stockTransfers.id, id), eq(stockTransfers.status, from)))
      .returning({ id: stockTransfers.id });
    if (!row) {
      const [current] = await tx
        .select({ status: stockTransfers.status })
        .from(stockTransfers)
        .where(eq(stockTransfers.id, id));
      if (!current) throw new NotFoundException('Stock transfer not found');
      throw wrongStatus(current.status);
    }
    await this.recordEvent(tx, id, from, to, actorId, details);
  }

  private async recordEvent(
    tx: DbExecutor,
    transferId: string,
    fromStatus: StockTransferStatus | null,
    toStatus: StockTransferStatus,
    actorId: string,
    details: TransitionDetails,
  ): Promise<void> {
    await tx.insert(stockTransferEvents).values({
      transferId,
      fromStatus,
      toStatus,
      actorId,
      note: details.note ?? null,
      estimatedDeliveryAt: details.estimatedDeliveryAt ?? null,
    });
  }

  private selectSummaries(db: DbExecutor) {
    return db
      .select({
        transfer: stockTransfers,
        fromWarehouseName: fromWarehouse.name,
        toWarehouseName: toWarehouse.name,
        requestedByName: users.name,
        itemCount: sql<number>`(
          select count(*)::int from ${stockTransferItems}
          where ${stockTransferItems.transferId} = ${stockTransfers.id}
        )`,
      })
      .from(stockTransfers)
      .innerJoin(fromWarehouse, eq(fromWarehouse.id, stockTransfers.fromWarehouseId))
      .innerJoin(toWarehouse, eq(toWarehouse.id, stockTransfers.toWarehouseId))
      .innerJoin(users, eq(users.id, stockTransfers.requestedById));
  }
}

function wrongStatus(status: StockTransferStatus) {
  return new ConflictException(`This transfer is ${STATUS_LABELS[status]}`);
}

/** `q` matches the transfer number: "TR-00042", "42" and "00042" all find #42. */
function numberFilter(q: string): SQL {
  const digits = q.replace(/^tr-?/i, '').trim();
  if (!/^\d{1,9}$/.test(digits)) return sql`false`;
  return eq(stockTransfers.number, Number(digits));
}

/** The fields a transfer and its list summary share. */
function toBase(r: SummaryResult): Omit<StockTransferSummary, 'itemCount'> {
  const t = r.transfer;
  return {
    id: t.id,
    number: t.number,
    status: t.status,
    fromWarehouse: { id: t.fromWarehouseId, name: r.fromWarehouseName },
    toWarehouse: { id: t.toWarehouseId, name: r.toWarehouseName },
    note: t.note,
    estimatedDeliveryAt: t.estimatedDeliveryAt?.toISOString() ?? null,
    requestedBy: { id: t.requestedById, name: r.requestedByName },
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
  };
}

function toSummary(r: SummaryResult): StockTransferSummary {
  return { ...toBase(r), itemCount: r.itemCount };
}
