import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  SaveSupplier,
  Supplier,
  SupplierList,
  SupplierSortColumn,
} from '@quaxly/shared';
import {
  type AnyColumn,
  and,
  asc,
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
  isUniqueViolation,
  likePattern,
  orderBy,
  pageOffset,
  statusFilter,
} from '../../core/database';
import {
  type Address,
  addresses,
  type SupplierRow,
  suppliers,
} from '../../core/database/schema';
import {
  deleteAddress,
  insertAddress,
  toAddressResponse,
  upsertAddress,
} from '../addresses';
import type { ListSuppliersQueryDto } from './suppliers.dto';

const NAME_TAKEN = 'A supplier with this name already exists';

@Injectable()
export class SuppliersService {
  private readonly logger = new Logger(SuppliersService.name);

  constructor(@InjectDb() private readonly db: Database) {}

  async list(query: ListSuppliersQueryDto): Promise<SupplierList> {
    const pattern = query.q ? likePattern(query.q) : undefined;
    const where = and(
      pattern
        ? or(
            ilike(suppliers.name, pattern),
            ilike(suppliers.contactName, pattern),
            ilike(suppliers.email, pattern),
            ilike(suppliers.phone, pattern),
            ilike(addresses.city, pattern),
          )
        : undefined,
      statusFilter(suppliers.deactivatedAt, query.status),
    );

    const sortColumns: Record<SupplierSortColumn, AnyColumn | SQL> = {
      name: sql`lower(${suppliers.name})`,
      contactName: sql`lower(${suppliers.contactName})`,
      city: sql`lower(${addresses.city})`,
      createdAt: suppliers.createdAt,
      updatedAt: suppliers.updatedAt,
    };

    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select({ supplier: suppliers, address: addresses })
        .from(suppliers)
        .leftJoin(addresses, eq(addresses.id, suppliers.addressId))
        .where(where)
        .orderBy(
          orderBy(sortColumns[query.sort], query.order),
          asc(suppliers.id),
        )
        .limit(query.pageSize)
        .offset(pageOffset(query.page, query.pageSize)),
      this.db
        .select({ total: count() })
        .from(suppliers)
        .leftJoin(addresses, eq(addresses.id, suppliers.addressId))
        .where(where),
    ]);

    return {
      items: rows.map((r) => toSupplier(r.supplier, r.address)),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async getById(id: string): Promise<Supplier> {
    const [row] = await this.db
      .select({ supplier: suppliers, address: addresses })
      .from(suppliers)
      .leftJoin(addresses, eq(addresses.id, suppliers.addressId))
      .where(eq(suppliers.id, id));
    if (!row) throw new NotFoundException('Supplier not found');
    return toSupplier(row.supplier, row.address);
  }

  async create(input: SaveSupplier): Promise<Supplier> {
    const id = await this.withNameConflict(() =>
      this.db.transaction(async (tx) => {
        const addressId = input.address
          ? await insertAddress(tx, input.address)
          : null;
        const [row] = await tx
          .insert(suppliers)
          .values({ ...toValues(input), addressId })
          .returning({ id: suppliers.id });
        return row.id;
      }),
    );
    this.logger.log({ supplierId: id }, 'Supplier created');
    return this.getById(id);
  }

  /** Full replacement: no `address` removes the supplier's address. */
  async update(id: string, input: SaveSupplier): Promise<Supplier> {
    await this.withNameConflict(() =>
      this.db.transaction(async (tx) => {
        // Lock the row so concurrent saves don't create two addresses.
        const [existing] = await tx
          .select({ addressId: suppliers.addressId })
          .from(suppliers)
          .where(eq(suppliers.id, id))
          .for('update');
        if (!existing) throw new NotFoundException('Supplier not found');

        const addressId = input.address
          ? await upsertAddress(tx, existing.addressId, input.address)
          : null;
        await tx
          .update(suppliers)
          .set({ ...toValues(input), addressId })
          .where(eq(suppliers.id, id));
        if (!input.address && existing.addressId) {
          await deleteAddress(tx, existing.addressId);
        }
      }),
    );
    this.logger.log({ supplierId: id }, 'Supplier updated');
    return this.getById(id);
  }

  /** Deactivating is a soft delete; activating restores the supplier. */
  async setStatus(id: string, active: boolean): Promise<Supplier> {
    const [row] = await this.db
      .update(suppliers)
      .set({ deactivatedAt: active ? null : new Date() })
      .where(
        and(
          eq(suppliers.id, id),
          // No-op updates (already in that state) don't bump updatedAt.
          active
            ? isNotNull(suppliers.deactivatedAt)
            : isNull(suppliers.deactivatedAt),
        ),
      )
      .returning({ id: suppliers.id });
    if (row) {
      this.logger.log({ supplierId: id, active }, 'Supplier status changed');
    }
    return this.getById(id);
  }

  /** Permanently deletes the supplier and its address. */
  async delete(id: string): Promise<void> {
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .delete(suppliers)
        .where(eq(suppliers.id, id))
        .returning({ addressId: suppliers.addressId });
      if (!row) throw new NotFoundException('Supplier not found');
      if (row.addressId) await deleteAddress(tx, row.addressId);
    });
    this.logger.log({ supplierId: id }, 'Supplier deleted');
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

function toValues(input: SaveSupplier) {
  return {
    name: input.name,
    contactName: input.contactName ?? null,
    email: input.email ?? null,
    phone: input.phone ?? null,
    websiteUrl: input.websiteUrl ?? null,
    notes: input.notes ?? null,
  };
}

function toSupplier(row: SupplierRow, address: Address | null): Supplier {
  return {
    id: row.id,
    name: row.name,
    contactName: row.contactName,
    email: row.email,
    phone: row.phone,
    websiteUrl: row.websiteUrl,
    notes: row.notes,
    address: address ? toAddressResponse(address) : null,
    status: row.deactivatedAt ? 'deactivated' : 'active',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deactivatedAt: row.deactivatedAt?.toISOString() ?? null,
  };
}
