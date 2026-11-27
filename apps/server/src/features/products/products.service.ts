import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  NamedRef,
  Product,
  ProductList,
  ProductSortColumn,
  SaveProduct,
} from '@quaxly/shared';
import {
  type AnyColumn,
  and,
  asc,
  count,
  eq,
  exists,
  ilike,
  inArray,
  isNotNull,
  isNull,
  notInArray,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import {
  Database,
  DbExecutor,
  InjectDb,
  isForeignKeyViolation,
  isUniqueViolation,
  likePattern,
  paginate,
  sortBy,
  statusFilter,
} from '../../core/database';
import {
  productBrands,
  categories,
  productCategoryLinks,
  type ProductRow,
  products,
} from '../../core/database/schema';
import type { ListProductsQueryDto } from './products.dto';

const NAME_TAKEN = 'A product with this name already exists';
const NOT_FOUND = 'Product not found';
const UNKNOWN_CATEGORY = 'One or more categories were not found';

// Correlated subqueries name their columns explicitly: Drizzle leaves columns
// unqualified in single-table selects, which would resolve inside the subquery.
const productColumns = {
  product: products,
  brandCount: sql<number>`(
    select count(*) from ${productBrands} as pb
    where pb.product_id = ${products}.id
  )`.mapWith(Number),
};

type ProductResult = { product: ProductRow; brandCount: number };

@Injectable()
export class ProductsService {
  private readonly logger = new Logger(ProductsService.name);

  constructor(@InjectDb() private readonly db: Database) {}

  async list(query: ListProductsQueryDto): Promise<ProductList> {
    const pattern = query.q ? likePattern(query.q) : undefined;
    const where = and(
      pattern
        ? or(ilike(products.name, pattern), ilike(products.description, pattern))
        : undefined,
      statusFilter(products.deactivatedAt, query.status),
      query.categoryId
        ? exists(
            this.db
              .select({ one: sql`1` })
              .from(productCategoryLinks)
              .where(
                and(
                  eq(productCategoryLinks.productId, products.id),
                  eq(productCategoryLinks.categoryId, query.categoryId),
                ),
              ),
          )
        : undefined,
      query.brandId
        ? exists(
            this.db
              .select({ one: sql`1` })
              .from(productBrands)
              .where(
                and(
                  eq(productBrands.productId, products.id),
                  eq(productBrands.brandId, query.brandId),
                ),
              ),
          )
        : undefined,
    );

    const sortColumns: Record<ProductSortColumn, AnyColumn | SQL> = {
      name: sql`lower(${products.name})`,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt,
    };

    return paginate(
      query,
      {
        rows: (limit, offset) =>
          this.db
            .select(productColumns)
            .from(products)
            .where(where)
            .orderBy(...sortBy(sortColumns, query, products.id))
            .limit(limit)
            .offset(offset),
        total: this.db.select({ total: count() }).from(products).where(where),
      },
      (rows) => this.toProducts(rows),
    );
  }

  async getById(id: string): Promise<Product> {
    const rows = await this.db
      .select(productColumns)
      .from(products)
      .where(eq(products.id, id));
    if (!rows.length) throw new NotFoundException(NOT_FOUND);
    return (await this.toProducts(rows))[0];
  }

  async create(input: SaveProduct): Promise<Product> {
    const id = await this.withConflict(() =>
      this.db.transaction(async (tx) => {
        const [row] = await tx
          .insert(products)
          .values(toValues(input))
          .returning({ id: products.id });
        await replaceCategories(tx, row.id, input.categoryIds);
        return row.id;
      }),
    );
    this.logger.log({ productId: id }, 'Product created');
    return this.getById(id);
  }

  /** Full replacement, including the set of categories. */
  async update(id: string, input: SaveProduct): Promise<Product> {
    await this.withConflict(() =>
      this.db.transaction(async (tx) => {
        const [row] = await tx
          .update(products)
          .set(toValues(input))
          .where(eq(products.id, id))
          .returning({ id: products.id });
        if (!row) throw new NotFoundException(NOT_FOUND);
        await replaceCategories(tx, id, input.categoryIds);
      }),
    );
    this.logger.log({ productId: id }, 'Product updated');
    return this.getById(id);
  }

  /** Deactivating is a soft delete; activating restores the product. */
  async setStatus(id: string, active: boolean): Promise<Product> {
    const [row] = await this.db
      .update(products)
      .set({ deactivatedAt: active ? null : new Date() })
      .where(
        and(
          eq(products.id, id),
          // No-op updates (already in that state) don't bump updatedAt.
          active
            ? isNotNull(products.deactivatedAt)
            : isNull(products.deactivatedAt),
        ),
      )
      .returning({ id: products.id });
    if (row) this.logger.log({ productId: id, active }, 'Product status changed');
    return this.getById(id);
  }

  /** Permanently deletes the product with its brand items and their supplier prices. */
  async delete(id: string): Promise<void> {
    let row: { id: string } | undefined;
    try {
      [row] = await this.db
        .delete(products)
        .where(eq(products.id, id))
        .returning({ id: products.id });
    } catch (err) {
      // Its brand items are kept by stock levels and movements (ON DELETE RESTRICT).
      if (isForeignKeyViolation(err)) {
        throw new ConflictException(
          'This product has stock history; deactivate it instead',
        );
      }
      throw err;
    }
    if (!row) throw new NotFoundException(NOT_FOUND);
    this.logger.log({ productId: id }, 'Product deleted');
  }

  /** Maps rows to responses, loading the categories of just these products. */
  private async toProducts(rows: ProductResult[]): Promise<Product[]> {
    const ids = rows.map((r) => r.product.id);
    const links = ids.length
      ? await this.db
          .select({
            productId: productCategoryLinks.productId,
            id: categories.id,
            name: categories.name,
          })
          .from(productCategoryLinks)
          .innerJoin(
            categories,
            eq(categories.id, productCategoryLinks.categoryId),
          )
          .where(inArray(productCategoryLinks.productId, ids))
          .orderBy(asc(sql`lower(${categories.name})`))
      : [];

    const byProduct = new Map<string, NamedRef[]>();
    for (const { productId, id, name } of links) {
      const list = byProduct.get(productId) ?? [];
      list.push({ id, name });
      byProduct.set(productId, list);
    }
    return rows.map((r) => toProduct(r, byProduct.get(r.product.id) ?? []));
  }

  private async withConflict<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (isUniqueViolation(err, 'products_name_unique')) {
        throw new ConflictException(NAME_TAKEN);
      }
      // A category was deleted between the check and the insert.
      if (isForeignKeyViolation(err)) throw new BadRequestException(UNKNOWN_CATEGORY);
      throw err;
    }
  }
}

/** Makes the product's category links exactly `categoryIds`. */
async function replaceCategories(
  tx: DbExecutor,
  productId: string,
  categoryIds: string[],
) {
  if (categoryIds.length) {
    const found = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(inArray(categories.id, categoryIds));
    if (found.length !== categoryIds.length) {
      throw new BadRequestException(UNKNOWN_CATEGORY);
    }
  }

  await tx
    .delete(productCategoryLinks)
    .where(
      and(
        eq(productCategoryLinks.productId, productId),
        categoryIds.length
          ? notInArray(productCategoryLinks.categoryId, categoryIds)
          : undefined,
      ),
    );
  if (categoryIds.length) {
    await tx
      .insert(productCategoryLinks)
      .values(categoryIds.map((categoryId) => ({ productId, categoryId })))
      .onConflictDoNothing();
  }
}

function toValues(input: SaveProduct) {
  return {
    name: input.name,
    description: input.description ?? null,
    unit: input.unit,
  };
}

function toProduct(r: ProductResult, categories: NamedRef[]): Product {
  const row = r.product;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    unit: row.unit,
    categories,
    brandCount: r.brandCount,
    status: row.deactivatedAt ? 'deactivated' : 'active',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deactivatedAt: row.deactivatedAt?.toISOString() ?? null,
  };
}
