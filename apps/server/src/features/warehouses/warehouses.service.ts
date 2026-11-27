import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  SaveWarehouse,
  Warehouse,
  WarehouseList,
  WarehouseSortColumn,
} from '@quaxly/shared';
import {
  type AnyColumn,
  and,
  count,
  eq,
  ilike,
  isNotNull,
  isNull,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import {
  Database,
  InjectDb,
  isForeignKeyViolation,
  isUniqueViolation,
  likePattern,
  paginate,
  sortBy,
  statusFilter,
} from '../../core/database';
import {
  type Address,
  addresses,
  type WarehouseRow,
  warehouses,
} from '../../core/database/schema';
import {
  deleteAddress,
  insertAddress,
  toAddressResponse,
  updateAddress,
} from '../addresses';
import type { ListWarehousesQueryDto } from './warehouses.dto';

const NAME_TAKEN = 'A warehouse with this name already exists';

@Injectable()
export class WarehousesService {
  private readonly logger = new Logger(WarehousesService.name);

  constructor(@InjectDb() private readonly db: Database) {}

  async list(query: ListWarehousesQueryDto): Promise<WarehouseList> {
    const pattern = query.q ? likePattern(query.q) : undefined;
    const where = and(
      pattern
        ? or(
            ilike(warehouses.name, pattern),
            ilike(warehouses.description, pattern),
            ilike(addresses.city, pattern),
            ilike(addresses.line1, pattern),
          )
        : undefined,
      statusFilter(warehouses.deactivatedAt, query.status),
    );

    const sortColumns: Record<WarehouseSortColumn, AnyColumn | SQL> = {
      name: sql`lower(${warehouses.name})`,
      city: sql`lower(${addresses.city})`,
      createdAt: warehouses.createdAt,
      updatedAt: warehouses.updatedAt,
    };

    return paginate(
      query,
      {
        rows: (limit, offset) =>
          this.db
            .select({ warehouse: warehouses, address: addresses })
            .from(warehouses)
            .innerJoin(addresses, eq(addresses.id, warehouses.addressId))
            .where(where)
            .orderBy(...sortBy(sortColumns, query, warehouses.id))
            .limit(limit)
            .offset(offset),
        total: this.db
          .select({ total: count() })
          .from(warehouses)
          .innerJoin(addresses, eq(addresses.id, warehouses.addressId))
          .where(where),
      },
      (rows) => rows.map((r) => toWarehouse(r.warehouse, r.address)),
    );
  }

  async getById(id: string): Promise<Warehouse> {
    const [row] = await this.db
      .select({ warehouse: warehouses, address: addresses })
      .from(warehouses)
      .innerJoin(addresses, eq(addresses.id, warehouses.addressId))
      .where(eq(warehouses.id, id));
    if (!row) throw new NotFoundException('Warehouse not found');
    return toWarehouse(row.warehouse, row.address);
  }

  async create(input: SaveWarehouse): Promise<Warehouse> {
    const id = await this.withNameConflict(() =>
      this.db.transaction(async (tx) => {
        const addressId = await insertAddress(tx, input.address);
        const [row] = await tx
          .insert(warehouses)
          .values({
            name: input.name,
            description: input.description ?? null,
            phone: input.phone ?? null,
            addressId,
          })
          .returning({ id: warehouses.id });
        return row.id;
      }),
    );
    this.logger.log({ warehouseId: id }, 'Warehouse created');
    return this.getById(id);
  }

  async update(id: string, input: SaveWarehouse): Promise<Warehouse> {
    await this.withNameConflict(() =>
      this.db.transaction(async (tx) => {
        const [row] = await tx
          .update(warehouses)
          .set({
            name: input.name,
            description: input.description ?? null,
            phone: input.phone ?? null,
          })
          .where(eq(warehouses.id, id))
          .returning({ addressId: warehouses.addressId });
        if (!row) throw new NotFoundException('Warehouse not found');
        await updateAddress(tx, row.addressId, input.address);
      }),
    );
    this.logger.log({ warehouseId: id }, 'Warehouse updated');
    return this.getById(id);
  }

  /** Deactivating is a soft delete; activating restores the warehouse. */
  async setStatus(id: string, active: boolean): Promise<Warehouse> {
    const [row] = await this.db
      .update(warehouses)
      .set({ deactivatedAt: active ? null : new Date() })
      .where(
        and(
          eq(warehouses.id, id),
          // No-op updates (already in that state) don't bump updatedAt.
          active
            ? isNotNull(warehouses.deactivatedAt)
            : isNull(warehouses.deactivatedAt),
        ),
      )
      .returning({ id: warehouses.id });
    if (row) {
      this.logger.log({ warehouseId: id, active }, 'Warehouse status changed');
    }
    return this.getById(id);
  }

  /** Permanently deletes the warehouse and its address. */
  async delete(id: string): Promise<void> {
    try {
      await this.db.transaction(async (tx) => {
        const [row] = await tx
          .delete(warehouses)
          .where(eq(warehouses.id, id))
          .returning({ addressId: warehouses.addressId });
        if (!row) throw new NotFoundException('Warehouse not found');
        await deleteAddress(tx, row.addressId);
      });
    } catch (err) {
      if (isForeignKeyViolation(err)) {
        throw new ConflictException(
          'This warehouse has stock history; deactivate it instead',
        );
      }
      throw err;
    }
    this.logger.log({ warehouseId: id }, 'Warehouse deleted');
  }

  private async withNameConflict<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (isUniqueViolation(err)) throw new ConflictException(NAME_TAKEN);
      throw err;
    }
  }
}

function toWarehouse(row: WarehouseRow, address: Address): Warehouse {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    phone: row.phone,
    address: toAddressResponse(address),
    status: row.deactivatedAt ? 'deactivated' : 'active',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deactivatedAt: row.deactivatedAt?.toISOString() ?? null,
  };
}
