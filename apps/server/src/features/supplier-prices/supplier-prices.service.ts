import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateSupplierPrice,
  SupplierPrice,
  SupplierPriceList,
  SupplierPriceSortColumn,
  UpdateSupplierPrice,
} from '@quaxly/shared';
import {
  type AnyColumn,
  and,
  count,
  eq,
  ilike,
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
} from '../../core/database';
import {
  brands,
  productBrands,
  products,
  type SupplierPriceRow,
  supplierPrices,
  suppliers,
} from '../../core/database/schema';
import type { ListSupplierPricesQueryDto } from './supplier-prices.dto';

const NOT_FOUND = 'Supplier price not found';
const DUPLICATE = 'This supplier already has a price for this item';

const priceColumns = {
  price: supplierPrices,
  productId: productBrands.productId,
  productName: products.name,
  brandId: productBrands.brandId,
  brandName: brands.name,
  sku: productBrands.sku,
  supplierName: suppliers.name,
};

type PriceResult = {
  price: SupplierPriceRow;
  productId: string;
  productName: string;
  brandId: string;
  brandName: string;
  sku: string | null;
  supplierName: string;
};

@Injectable()
export class SupplierPricesService {
  private readonly logger = new Logger(SupplierPricesService.name);

  constructor(@InjectDb() private readonly db: Database) {}

  async list(query: ListSupplierPricesQueryDto): Promise<SupplierPriceList> {
    const pattern = query.q ? likePattern(query.q) : undefined;
    const where = and(
      pattern
        ? or(
            ilike(suppliers.name, pattern),
            ilike(products.name, pattern),
            ilike(brands.name, pattern),
            ilike(productBrands.sku, pattern),
            ilike(supplierPrices.supplierSku, pattern),
          )
        : undefined,
      query.productBrandId
        ? eq(supplierPrices.productBrandId, query.productBrandId)
        : undefined,
      query.productId ? eq(productBrands.productId, query.productId) : undefined,
      query.brandId ? eq(productBrands.brandId, query.brandId) : undefined,
      query.supplierId ? eq(supplierPrices.supplierId, query.supplierId) : undefined,
    );

    const sortColumns: Record<SupplierPriceSortColumn, AnyColumn | SQL> = {
      costPrice: supplierPrices.costPrice,
      supplierName: sql`lower(${suppliers.name})`,
      productName: sql`lower(${products.name})`,
      brandName: sql`lower(${brands.name})`,
      updatedAt: supplierPrices.updatedAt,
    };

    return paginate(
      query,
      {
        rows: (limit, offset) =>
          this.selectPrices()
            .where(where)
            .orderBy(...sortBy(sortColumns, query, supplierPrices.id))
            .limit(limit)
            .offset(offset),
        total: this.db
          .select({ total: count() })
          .from(supplierPrices)
          .innerJoin(productBrands, eq(productBrands.id, supplierPrices.productBrandId))
          .innerJoin(products, eq(products.id, productBrands.productId))
          .innerJoin(brands, eq(brands.id, productBrands.brandId))
          .innerJoin(suppliers, eq(suppliers.id, supplierPrices.supplierId))
          .where(where),
      },
      (rows) => rows.map(toPrice),
    );
  }

  async getById(id: string): Promise<SupplierPrice> {
    const [row] = await this.selectPrices().where(eq(supplierPrices.id, id));
    if (!row) throw new NotFoundException(NOT_FOUND);
    return toPrice(row);
  }

  async create(input: CreateSupplierPrice): Promise<SupplierPrice> {
    await this.assertActive(input.productBrandId, input.supplierId);
    const [row] = await this.withConflict(() =>
      this.db
        .insert(supplierPrices)
        .values({
          productBrandId: input.productBrandId,
          supplierId: input.supplierId,
          ...toValues(input),
        })
        .returning({ id: supplierPrices.id }),
    );
    this.logger.log({ supplierPriceId: row.id }, 'Supplier price created');
    return this.getById(row.id);
  }

  /** Full replacement of the price details (item and supplier are fixed). */
  async update(id: string, input: UpdateSupplierPrice): Promise<SupplierPrice> {
    const [row] = await this.db
      .update(supplierPrices)
      .set(toValues(input))
      .where(eq(supplierPrices.id, id))
      .returning({ id: supplierPrices.id });
    if (!row) throw new NotFoundException(NOT_FOUND);
    this.logger.log({ supplierPriceId: id }, 'Supplier price updated');
    return this.getById(id);
  }

  async delete(id: string): Promise<void> {
    const [row] = await this.db
      .delete(supplierPrices)
      .where(eq(supplierPrices.id, id))
      .returning({ id: supplierPrices.id });
    if (!row) throw new NotFoundException(NOT_FOUND);
    this.logger.log({ supplierPriceId: id }, 'Supplier price deleted');
  }

  private selectPrices() {
    return this.db
      .select(priceColumns)
      .from(supplierPrices)
      .innerJoin(productBrands, eq(productBrands.id, supplierPrices.productBrandId))
      .innerJoin(products, eq(products.id, productBrands.productId))
      .innerJoin(brands, eq(brands.id, productBrands.brandId))
      .innerJoin(suppliers, eq(suppliers.id, supplierPrices.supplierId));
  }

  /** New prices need an active product item and an active supplier. */
  private async assertActive(productBrandId: string, supplierId: string) {
    const [[item], [supplier]] = await Promise.all([
      this.db
        .select({ deactivatedAt: productBrands.deactivatedAt })
        .from(productBrands)
        .where(eq(productBrands.id, productBrandId)),
      this.db
        .select({ deactivatedAt: suppliers.deactivatedAt })
        .from(suppliers)
        .where(eq(suppliers.id, supplierId)),
    ]);
    if (!item) throw new BadRequestException('Product item not found');
    if (item.deactivatedAt) {
      throw new BadRequestException('The product item is deactivated');
    }
    if (!supplier) throw new BadRequestException('Supplier not found');
    if (supplier.deactivatedAt) {
      throw new BadRequestException('The supplier is deactivated');
    }
  }

  private async withConflict<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (isUniqueViolation(err)) throw new ConflictException(DUPLICATE);
      // The item or supplier was deleted between the check and the insert.
      if (isForeignKeyViolation(err)) {
        throw new BadRequestException('Product item or supplier not found');
      }
      throw err;
    }
  }
}

function toValues(input: UpdateSupplierPrice) {
  return {
    costPrice: input.costPrice,
    supplierSku: input.supplierSku ?? null,
    notes: input.notes ?? null,
  };
}

function toPrice(r: PriceResult): SupplierPrice {
  const row = r.price;
  return {
    id: row.id,
    productBrand: {
      id: row.productBrandId,
      productId: r.productId,
      productName: r.productName,
      brandId: r.brandId,
      brandName: r.brandName,
      sku: r.sku,
    },
    supplier: { id: row.supplierId, name: r.supplierName },
    costPrice: row.costPrice,
    supplierSku: row.supplierSku,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
