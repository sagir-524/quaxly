import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  Brand,
  BrandList,
  BrandSortColumn,
  SaveBrand,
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
import { type BrandRow, brands } from '../../core/database/schema';
import type { ListBrandsQueryDto } from './brands.dto';

const NAME_TAKEN = 'A brand with this name already exists';

@Injectable()
export class BrandsService {
  private readonly logger = new Logger(BrandsService.name);

  constructor(@InjectDb() private readonly db: Database) {}

  async list(query: ListBrandsQueryDto): Promise<BrandList> {
    const pattern = query.q ? likePattern(query.q) : undefined;
    const where = and(
      pattern
        ? or(ilike(brands.name, pattern), ilike(brands.description, pattern))
        : undefined,
      statusFilter(brands.deactivatedAt, query.status),
    );

    const sortColumns: Record<BrandSortColumn, AnyColumn | SQL> = {
      name: sql`lower(${brands.name})`,
      createdAt: brands.createdAt,
      updatedAt: brands.updatedAt,
    };

    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select()
        .from(brands)
        .where(where)
        .orderBy(orderBy(sortColumns[query.sort], query.order), asc(brands.id))
        .limit(query.pageSize)
        .offset(pageOffset(query.page, query.pageSize)),
      this.db.select({ total: count() }).from(brands).where(where),
    ]);

    return {
      items: rows.map(toBrand),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async getById(id: string): Promise<Brand> {
    const [row] = await this.db.select().from(brands).where(eq(brands.id, id));
    if (!row) throw new NotFoundException('Brand not found');
    return toBrand(row);
  }

  async create(input: SaveBrand): Promise<Brand> {
    const [row] = await this.withNameConflict(() =>
      this.db.insert(brands).values(toValues(input)).returning(),
    );
    this.logger.log({ brandId: row.id }, 'Brand created');
    return toBrand(row);
  }

  async update(id: string, input: SaveBrand): Promise<Brand> {
    const [row] = await this.withNameConflict(() =>
      this.db
        .update(brands)
        .set(toValues(input))
        .where(eq(brands.id, id))
        .returning(),
    );
    if (!row) throw new NotFoundException('Brand not found');
    this.logger.log({ brandId: id }, 'Brand updated');
    return toBrand(row);
  }

  /** Deactivating is a soft delete; activating restores the brand. */
  async setStatus(id: string, active: boolean): Promise<Brand> {
    const [row] = await this.db
      .update(brands)
      .set({ deactivatedAt: active ? null : new Date() })
      .where(
        and(
          eq(brands.id, id),
          // No-op updates (already in that state) don't bump updatedAt.
          active ? isNotNull(brands.deactivatedAt) : isNull(brands.deactivatedAt),
        ),
      )
      .returning({ id: brands.id });
    if (row) this.logger.log({ brandId: id, active }, 'Brand status changed');
    return this.getById(id);
  }

  /** Permanently deletes the brand. */
  async delete(id: string): Promise<void> {
    const [row] = await this.db
      .delete(brands)
      .where(eq(brands.id, id))
      .returning({ id: brands.id });
    if (!row) throw new NotFoundException('Brand not found');
    this.logger.log({ brandId: id }, 'Brand deleted');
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

function toValues(input: SaveBrand) {
  return {
    name: input.name,
    description: input.description ?? null,
    logoUrl: input.logoUrl ?? null,
    websiteUrl: input.websiteUrl ?? null,
  };
}

function toBrand(row: BrandRow): Brand {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    logoUrl: row.logoUrl,
    websiteUrl: row.websiteUrl,
    status: row.deactivatedAt ? 'deactivated' : 'active',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deactivatedAt: row.deactivatedAt?.toISOString() ?? null,
  };
}
