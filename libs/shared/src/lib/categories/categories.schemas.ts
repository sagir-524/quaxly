import * as z from 'zod/mini';
import {
  isoDateTimeSchema,
  listQueryShape,
  named,
  namedRefSchema,
  optionalText,
  paginatedSchema,
  recordStatusSchema,
  requiredText,
} from '../common/common.schemas';

// Product categories: a tree (each category has an optional parent). Products are
// linked to any number of categories (see ../products).

export const CATEGORY_NAME_MAX_LENGTH = 100;
export const CATEGORY_DESCRIPTION_MAX_LENGTH = 1000;

export const categorySchema = named(
  z.object({
    id: z.uuid(),
    name: z.string(),
    description: z.nullable(z.string()),
    parentId: z.nullable(z.uuid()),
    parent: z.nullable(namedRefSchema),
    /** Number of direct subcategories. */
    childCount: z.number().check(z.int(), z.nonnegative()),
    /** Number of products directly in this category. */
    productCount: z.number().check(z.int(), z.nonnegative()),
    status: recordStatusSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
    deactivatedAt: z.nullable(isoDateTimeSchema),
  }),
  'Category',
);
export type Category = z.infer<typeof categorySchema>;

export const CATEGORY_SORT_COLUMNS = [
  'name',
  'createdAt',
  'updatedAt',
] as const;
export type CategorySortColumn =
  (typeof CATEGORY_SORT_COLUMNS)[number];

/** GET /api/categories */
export const listCategoriesQuerySchema = named(
  z.object({
    ...listQueryShape(CATEGORY_SORT_COLUMNS, 'name'),
    status: z.optional(recordStatusSchema),
    /** Only the children of this category; `root` for top-level categories. */
    parentId: z.optional(z.union([z.literal('root'), z.uuid()])),
  }),
  'ListCategoriesQuery',
);
export type ListCategoriesQuery = z.input<
  typeof listCategoriesQuerySchema
>;

export const categoryListSchema = paginatedSchema(
  categorySchema,
  'CategoryList',
);
export type CategoryList = z.infer<typeof categoryListSchema>;

/** POST /api/categories and PATCH /api/categories/:id (full replacement). */
export const saveCategoryRequestSchema = named(
  z.object({
    name: requiredText(
      'Enter a category name.',
      CATEGORY_NAME_MAX_LENGTH,
    ),
    description: z.optional(optionalText(CATEGORY_DESCRIPTION_MAX_LENGTH)),
    /** Null or missing for a top-level category. */
    parentId: z.optional(z.nullable(z.uuid())),
  }),
  'SaveCategoryRequest',
);
export type SaveCategoryRequest = z.input<
  typeof saveCategoryRequestSchema
>;
export type SaveCategory = z.output<
  typeof saveCategoryRequestSchema
>;
