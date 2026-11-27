import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  CreateProductBrand,
  ProductBrand,
  ProductBrandList,
  ProductBrandSortColumn,
  UpdateProductBrand,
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
  brands,
  type ProductBrandRow,
  productBrands,
  products,
  supplierPrices,
} from '../../core/database/schema';
import type { ListProductBrandsQueryDto } from './product-brands.dto';

const NOT_FOUND = 'Product item not found';
const DUPLICATE_ITEM = 'This product already has an item for that brand';
const SKU_TAKEN = 'Another product item already uses this SKU';

const itemColumns = {
  item: productBrands,
  productName: products.name,
  productUnit: products.unit,
  brandName: brands.name,
  // Correlated subquery names its columns explicitly (see ProductsService).
  supplierCount: sql<number>`(
    select count(*) from ${supplierPrices} as sp
    where sp.product_brand_id = ${productBrands}.id
  )`.mapWith(Number),
};

type ItemResult = {
  item: ProductBrandRow;
  productName: string;
  productUnit: string;
  brandName: string;
  supplierCount: number;
};

@Injectable()
export class ProductBrandsService {
  private readonly logger = new Logger(ProductBrandsService.name);

  constructor(@InjectDb() private readonly db: Database) {}

  async list(query: ListProductBrandsQueryDto): Promise<ProductBrandList> {
    const pattern = query.q ? likePattern(query.q) : undefined;
    const where = and(
      pattern
        ? or(
            ilike(products.name, pattern),
            ilike(brands.name, pattern),
            ilike(productBrands.sku, pattern),
          )
        : undefined,
      statusFilter(productBrands.deactivatedAt, query.status),
      query.productId ? eq(productBrands.productId, query.productId) : undefined,
      query.brandId ? eq(productBrands.brandId, query.brandId) : undefined,
    );

    const sortColumns: Record<ProductBrandSortColumn, AnyColumn | SQL> = {
      productName: sql`lower(${products.name})`,
      brandName: sql`lower(${brands.name})`,
      sku: sql`lower(${productBrands.sku})`,
      sellPrice: productBrands.sellPrice,
      createdAt: productBrands.createdAt,
      updatedAt: productBrands.updatedAt,
    };

    return paginate(
      query,
      {
        rows: (limit, offset) =>
          this.selectItems()
            .where(where)
            .orderBy(...sortBy(sortColumns, query, productBrands.id))
            .limit(limit)
            .offset(offset),
        total: this.db
          .select({ total: count() })
          .from(productBrands)
          .innerJoin(products, eq(products.id, productBrands.productId))
          .innerJoin(brands, eq(brands.id, productBrands.brandId))
          .where(where),
      },
      (rows) => rows.map(toItem),
    );
  }

  async getById(id: string): Promise<ProductBrand> {
    const [row] = await this.selectItems().where(eq(productBrands.id, id));
    if (!row) throw new NotFoundException(NOT_FOUND);
    return toItem(row);
  }

  async create(input: CreateProductBrand): Promise<ProductBrand> {
    await this.assertActive(input.productId, input.brandId);
    const [row] = await this.withConflict(() =>
      this.db
        .insert(productBrands)
        .values({
          productId: input.productId,
          brandId: input.brandId,
          sku: input.sku ?? null,
          sellPrice: input.sellPrice,
        })
        .returning({ id: productBrands.id }),
    );
    this.logger.log({ productBrandId: row.id }, 'Product item created');
    return this.getById(row.id);
  }

  /** Full replacement of the SKU and sell price (product and brand are fixed). */
  async update(id: string, input: UpdateProductBrand): Promise<ProductBrand> {
    const [row] = await this.withConflict(() =>
      this.db
        .update(productBrands)
        .set({ sku: input.sku ?? null, sellPrice: input.sellPrice })
        .where(eq(productBrands.id, id))
        .returning({ id: productBrands.id }),
    );
    if (!row) throw new NotFoundException(NOT_FOUND);
    this.logger.log({ productBrandId: id }, 'Product item updated');
    return this.getById(id);
  }

  /** Deactivating is a soft delete; activating restores the item. */
  async setStatus(id: string, active: boolean): Promise<ProductBrand> {
    const [row] = await this.db
      .update(productBrands)
      .set({ deactivatedAt: active ? null : new Date() })
      .where(
        and(
          eq(productBrands.id, id),
          // No-op updates (already in that state) don't bump updatedAt.
          active
            ? isNotNull(productBrands.deactivatedAt)
            : isNull(productBrands.deactivatedAt),
        ),
      )
      .returning({ id: productBrands.id });
    if (row) {
      this.logger.log({ productBrandId: id, active }, 'Product item status changed');
    }
    return this.getById(id);
  }

  /** Permanently deletes the item with its supplier prices. */
  async delete(id: string): Promise<void> {
    let row: { id: string } | undefined;
    try {
      [row] = await this.db
        .delete(productBrands)
        .where(eq(productBrands.id, id))
        .returning({ id: productBrands.id });
    } catch (err) {
      if (isForeignKeyViolation(err)) {
        throw new ConflictException(
          'This item has stock history; deactivate it instead',
        );
      }
      throw err;
    }
    if (!row) throw new NotFoundException(NOT_FOUND);
    this.logger.log({ productBrandId: id }, 'Product item deleted');
  }

  private selectItems() {
    return this.db
      .select(itemColumns)
      .from(productBrands)
      .innerJoin(products, eq(products.id, productBrands.productId))
      .innerJoin(brands, eq(brands.id, productBrands.brandId));
  }

  /** New items need an active product and an active brand. */
  private async assertActive(productId: string, brandId: string) {
    const [[product], [brand]] = await Promise.all([
      this.db
        .select({ deactivatedAt: products.deactivatedAt })
        .from(products)
        .where(eq(products.id, productId)),
      this.db
        .select({ deactivatedAt: brands.deactivatedAt })
        .from(brands)
        .where(eq(brands.id, brandId)),
    ]);
    if (!product) throw new BadRequestException('Product not found');
    if (product.deactivatedAt) {
      throw new BadRequestException('The product is deactivated');
    }
    if (!brand) throw new BadRequestException('Brand not found');
    if (brand.deactivatedAt) {
      throw new BadRequestException('The brand is deactivated');
    }
  }

  private async withConflict<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (isUniqueViolation(err, 'product_brands_product_brand_unique')) {
        throw new ConflictException(DUPLICATE_ITEM);
      }
      if (isUniqueViolation(err, 'product_brands_sku_unique')) {
        throw new ConflictException(SKU_TAKEN);
      }
      // The product or brand was deleted between the check and the insert.
      if (isForeignKeyViolation(err)) {
        throw new BadRequestException('Product or brand not found');
      }
      throw err;
    }
  }
}

function toItem(r: ItemResult): ProductBrand {
  const row = r.item;
  return {
    id: row.id,
    product: { id: row.productId, name: r.productName, unit: r.productUnit },
    brand: { id: row.brandId, name: r.brandName },
    sku: row.sku,
    sellPrice: row.sellPrice,
    supplierCount: r.supplierCount,
    status: row.deactivatedAt ? 'deactivated' : 'active',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deactivatedAt: row.deactivatedAt?.toISOString() ?? null,
  };
}
