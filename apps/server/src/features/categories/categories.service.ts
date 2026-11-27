import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  Category,
  CategoryList,
  CategorySortColumn,
  SaveCategory,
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
import { alias } from 'drizzle-orm/pg-core';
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
  categories,
  productCategoryLinks,
  type CategoryRow,
} from '../../core/database/schema';
import type { ListCategoriesQueryDto } from './categories.dto';

const NAME_TAKEN = 'A category with this name already exists under this parent';
const NOT_FOUND = 'Category not found';

/** Arbitrary constant: serializes category moves so two can't form a cycle together. */
const TREE_LOCK_ID = 7_351_204_219;

const parent = alias(categories, 'parent');

/** The columns every category response is built from. */
const categoryColumns = {
  category: categories,
  parentName: parent.name,
  // Correlated subqueries name their columns explicitly (see ProductsService).
  childCount: sql<number>`(
    select count(*) from ${categories} as child
    where child.parent_id = ${categories}.id
  )`.mapWith(Number),
  productCount: sql<number>`(
    select count(*) from ${productCategoryLinks} as link
    where link.category_id = ${categories}.id
  )`.mapWith(Number),
};

type CategoryResult = {
  category: CategoryRow;
  parentName: string | null;
  childCount: number;
  productCount: number;
};

@Injectable()
export class CategoriesService {
  private readonly logger = new Logger(CategoriesService.name);

  constructor(@InjectDb() private readonly db: Database) {}

  async list(query: ListCategoriesQueryDto): Promise<CategoryList> {
    const pattern = query.q ? likePattern(query.q) : undefined;
    const where = and(
      pattern
        ? or(
            ilike(categories.name, pattern),
            ilike(categories.description, pattern),
          )
        : undefined,
      statusFilter(categories.deactivatedAt, query.status),
      query.parentId === 'root'
        ? isNull(categories.parentId)
        : query.parentId
          ? eq(categories.parentId, query.parentId)
          : undefined,
    );

    const sortColumns: Record<CategorySortColumn, AnyColumn | SQL> = {
      name: sql`lower(${categories.name})`,
      createdAt: categories.createdAt,
      updatedAt: categories.updatedAt,
    };

    return paginate(
      query,
      {
        rows: (limit, offset) =>
          this.db
            .select(categoryColumns)
            .from(categories)
            .leftJoin(parent, eq(parent.id, categories.parentId))
            .where(where)
            .orderBy(...sortBy(sortColumns, query, categories.id))
            .limit(limit)
            .offset(offset),
        total: this.db
          .select({ total: count() })
          .from(categories)
          .where(where),
      },
      (rows) => rows.map(toCategory),
    );
  }

  async getById(id: string): Promise<Category> {
    const [row] = await this.db
      .select(categoryColumns)
      .from(categories)
      .leftJoin(parent, eq(parent.id, categories.parentId))
      .where(eq(categories.id, id));
    if (!row) throw new NotFoundException(NOT_FOUND);
    return toCategory(row);
  }

  async create(input: SaveCategory): Promise<Category> {
    const id = await this.withConflict(() =>
      this.db.transaction(async (tx) => {
        const parentId = input.parentId ?? null;
        if (parentId) await assertParentExists(tx, parentId);
        const [row] = await tx
          .insert(categories)
          .values({ ...toValues(input), parentId })
          .returning({ id: categories.id });
        return row.id;
      }),
    );
    this.logger.log({ categoryId: id }, 'Category created');
    return this.getById(id);
  }

  /** Full replacement; changing `parentId` moves the category (with its subtree). */
  async update(id: string, input: SaveCategory): Promise<Category> {
    await this.withConflict(() =>
      this.db.transaction(async (tx) => {
        const parentId = input.parentId ?? null;
        if (parentId) {
          await tx.execute(sql`select pg_advisory_xact_lock(${TREE_LOCK_ID})`);
          if (parentId === id) {
            throw new BadRequestException('A category cannot be its own parent');
          }
          await assertParentExists(tx, parentId);
          if (await isDescendant(tx, parentId, id)) {
            throw new BadRequestException(
              'A category cannot be moved under one of its own subcategories',
            );
          }
        }
        const [row] = await tx
          .update(categories)
          .set({ ...toValues(input), parentId })
          .where(eq(categories.id, id))
          .returning({ id: categories.id });
        if (!row) throw new NotFoundException(NOT_FOUND);
      }),
    );
    this.logger.log({ categoryId: id }, 'Category updated');
    return this.getById(id);
  }

  /** Deactivating is a soft delete; activating restores the category. */
  async setStatus(id: string, active: boolean): Promise<Category> {
    const [row] = await this.db
      .update(categories)
      .set({ deactivatedAt: active ? null : new Date() })
      .where(
        and(
          eq(categories.id, id),
          // No-op updates (already in that state) don't bump updatedAt.
          active
            ? isNotNull(categories.deactivatedAt)
            : isNull(categories.deactivatedAt),
        ),
      )
      .returning({ id: categories.id });
    if (row) {
      this.logger.log({ categoryId: id, active }, 'Category status changed');
    }
    return this.getById(id);
  }

  /** Permanently deletes the category (products lose it). Refused while it has subcategories. */
  async delete(id: string): Promise<void> {
    try {
      const [row] = await this.db
        .delete(categories)
        .where(eq(categories.id, id))
        .returning({ id: categories.id });
      if (!row) throw new NotFoundException(NOT_FOUND);
    } catch (err) {
      if (isForeignKeyViolation(err)) {
        throw new ConflictException(
          'This category has subcategories; move or delete them first',
        );
      }
      throw err;
    }
    this.logger.log({ categoryId: id }, 'Category deleted');
  }

  private async withConflict<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (isUniqueViolation(err)) throw new ConflictException(NAME_TAKEN);
      if (isForeignKeyViolation(err)) {
        // The parent was deleted between the check and the write.
        throw new BadRequestException('Parent category not found');
      }
      throw err;
    }
  }
}

async function assertParentExists(db: DbExecutor, parentId: string) {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, parentId));
  if (!row) throw new BadRequestException('Parent category not found');
}

/** True when `candidateId` is `ancestorId` itself or somewhere below it. */
async function isDescendant(
  db: DbExecutor,
  candidateId: string,
  ancestorId: string,
): Promise<boolean> {
  // Walk up from the candidate; if we meet the ancestor, the candidate is in its subtree.
  const result = await db.execute<{ found: boolean }>(sql`
    with recursive chain(id, parent_id) as (
      select id, parent_id from ${categories} where id = ${candidateId}
      union
      select c.id, c.parent_id
      from ${categories} c join chain on c.id = chain.parent_id
    )
    select exists(select 1 from chain where id = ${ancestorId}) as found
  `);
  return result.rows[0]?.found === true;
}

function toValues(input: SaveCategory) {
  return {
    name: input.name,
    description: input.description ?? null,
  };
}

function toCategory(r: CategoryResult): Category {
  const row = r.category;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    parentId: row.parentId,
    parent:
      row.parentId && r.parentName !== null
        ? { id: row.parentId, name: r.parentName }
        : null,
    childCount: r.childCount,
    productCount: r.productCount,
    status: row.deactivatedAt ? 'deactivated' : 'active',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deactivatedAt: row.deactivatedAt?.toISOString() ?? null,
  };
}
