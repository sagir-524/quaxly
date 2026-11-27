import * as z from 'zod/mini';
import {
  isoDateTimeSchema,
  listQueryShape,
  moneySchema,
  named,
  namedRefSchema,
  optionalText,
  paginatedSchema,
  recordStatusSchema,
  requiredText,
} from '../common/common.schemas';

// The catalogue: categories (a tree, see ../categories) ⟷ generic products ─< product-brand items
// (our sell price) ─< supplier prices (what each supplier charges us).

export const PRODUCT_NAME_MAX_LENGTH = 200;
export const PRODUCT_DESCRIPTION_MAX_LENGTH = 2000;
export const PRODUCT_UNIT_MAX_LENGTH = 20;
export const SKU_MAX_LENGTH = 64;
export const PRICE_NOTES_MAX_LENGTH = 1000;
export const MAX_CATEGORIES_PER_PRODUCT = 50;

// ── Products (generic, brand independent) ───────────────────────────────────

export const productSchema = named(
  z.object({
    id: z.uuid(),
    name: z.string(),
    description: z.nullable(z.string()),
    unit: z.string(),
    categories: z.array(namedRefSchema),
    /** Number of brand items (any status) for this product. */
    brandCount: z.number().check(z.int(), z.nonnegative()),
    status: recordStatusSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
    deactivatedAt: z.nullable(isoDateTimeSchema),
  }),
  'Product',
);
export type Product = z.infer<typeof productSchema>;

export const PRODUCT_SORT_COLUMNS = ['name', 'createdAt', 'updatedAt'] as const;
export type ProductSortColumn = (typeof PRODUCT_SORT_COLUMNS)[number];

/** GET /api/products */
export const listProductsQuerySchema = named(
  z.object({
    ...listQueryShape(PRODUCT_SORT_COLUMNS, 'name'),
    status: z.optional(recordStatusSchema),
    /** Products directly in this category. */
    categoryId: z.optional(z.uuid()),
    /** Products with an item from this brand. */
    brandId: z.optional(z.uuid()),
  }),
  'ListProductsQuery',
);
export type ListProductsQuery = z.input<typeof listProductsQuerySchema>;

export const productListSchema = paginatedSchema(productSchema, 'ProductList');
export type ProductList = z.infer<typeof productListSchema>;

/** POST /api/products and PATCH /api/products/:id (full replacement). */
export const saveProductRequestSchema = named(
  z.object({
    name: requiredText('Enter a product name.', PRODUCT_NAME_MAX_LENGTH),
    description: z.optional(optionalText(PRODUCT_DESCRIPTION_MAX_LENGTH)),
    unit: requiredText(
      'Enter a unit, e.g. pcs or kg.',
      PRODUCT_UNIT_MAX_LENGTH,
    ),
    /** The product's categories; replaces the current set. Duplicates are ignored. */
    categoryIds: z._default(
      z.pipe(
        z
          .array(z.uuid())
          .check(
            z.maxLength(
              MAX_CATEGORIES_PER_PRODUCT,
              `Pick at most ${MAX_CATEGORIES_PER_PRODUCT} categories.`,
            ),
          ),
        z.transform((ids: string[]) => [...new Set(ids)]),
      ),
      [],
    ),
  }),
  'SaveProductRequest',
);
export type SaveProductRequest = z.input<typeof saveProductRequestSchema>;
export type SaveProduct = z.output<typeof saveProductRequestSchema>;

// ── Product-brand items (what we sell, with our sell price) ─────────────────

export const productBrandSchema = named(
  z.object({
    id: z.uuid(),
    product: z.object({ id: z.uuid(), name: z.string(), unit: z.string() }),
    brand: namedRefSchema,
    sku: z.nullable(z.string()),
    /** Our selling price, used for sell orders. */
    sellPrice: z.string(),
    /** Number of suppliers with a price for this item. */
    supplierCount: z.number().check(z.int(), z.nonnegative()),
    status: recordStatusSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
    deactivatedAt: z.nullable(isoDateTimeSchema),
  }),
  'ProductBrand',
);
export type ProductBrand = z.infer<typeof productBrandSchema>;

export const PRODUCT_BRAND_SORT_COLUMNS = [
  'productName',
  'brandName',
  'sku',
  'sellPrice',
  'createdAt',
  'updatedAt',
] as const;
export type ProductBrandSortColumn =
  (typeof PRODUCT_BRAND_SORT_COLUMNS)[number];

/** GET /api/product-brands */
export const listProductBrandsQuerySchema = named(
  z.object({
    ...listQueryShape(PRODUCT_BRAND_SORT_COLUMNS, 'productName'),
    status: z.optional(recordStatusSchema),
    productId: z.optional(z.uuid()),
    brandId: z.optional(z.uuid()),
  }),
  'ListProductBrandsQuery',
);
export type ListProductBrandsQuery = z.input<
  typeof listProductBrandsQuerySchema
>;

export const productBrandListSchema = paginatedSchema(
  productBrandSchema,
  'ProductBrandList',
);
export type ProductBrandList = z.infer<typeof productBrandListSchema>;

const skuSchema = z.optional(optionalText(SKU_MAX_LENGTH));

/** PATCH /api/product-brands/:id (full replacement; product and brand are fixed). */
export const updateProductBrandRequestSchema = named(
  z.object({
    sku: skuSchema,
    sellPrice: moneySchema,
  }),
  'UpdateProductBrandRequest',
);
export type UpdateProductBrandRequest = z.input<
  typeof updateProductBrandRequestSchema
>;
export type UpdateProductBrand = z.output<
  typeof updateProductBrandRequestSchema
>;

/** POST /api/product-brands */
export const createProductBrandRequestSchema = named(
  z.object({
    productId: z.uuid('Pick a product.'),
    brandId: z.uuid('Pick a brand.'),
    sku: skuSchema,
    sellPrice: moneySchema,
  }),
  'CreateProductBrandRequest',
);
export type CreateProductBrandRequest = z.input<
  typeof createProductBrandRequestSchema
>;
export type CreateProductBrand = z.output<
  typeof createProductBrandRequestSchema
>;

// ── Supplier prices (what suppliers charge us) ──────────────────────────────

export const supplierPriceSchema = named(
  z.object({
    id: z.uuid(),
    productBrand: z.object({
      id: z.uuid(),
      productId: z.uuid(),
      productName: z.string(),
      brandId: z.uuid(),
      brandName: z.string(),
      sku: z.nullable(z.string()),
    }),
    supplier: namedRefSchema,
    /** What the supplier charges us, used for purchase orders. */
    costPrice: z.string(),
    supplierSku: z.nullable(z.string()),
    notes: z.nullable(z.string()),
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
  }),
  'SupplierPrice',
);
export type SupplierPrice = z.infer<typeof supplierPriceSchema>;

export const SUPPLIER_PRICE_SORT_COLUMNS = [
  'costPrice',
  'supplierName',
  'productName',
  'brandName',
  'updatedAt',
] as const;
export type SupplierPriceSortColumn =
  (typeof SUPPLIER_PRICE_SORT_COLUMNS)[number];

/** GET /api/supplier-prices (cheapest first by default). */
export const listSupplierPricesQuerySchema = named(
  z.object({
    ...listQueryShape(SUPPLIER_PRICE_SORT_COLUMNS, 'costPrice'),
    productBrandId: z.optional(z.uuid()),
    productId: z.optional(z.uuid()),
    brandId: z.optional(z.uuid()),
    supplierId: z.optional(z.uuid()),
  }),
  'ListSupplierPricesQuery',
);
export type ListSupplierPricesQuery = z.input<
  typeof listSupplierPricesQuerySchema
>;

export const supplierPriceListSchema = paginatedSchema(
  supplierPriceSchema,
  'SupplierPriceList',
);
export type SupplierPriceList = z.infer<typeof supplierPriceListSchema>;

/** PATCH /api/supplier-prices/:id (full replacement; item and supplier are fixed). */
export const updateSupplierPriceRequestSchema = named(
  z.object({
    costPrice: moneySchema,
    supplierSku: skuSchema,
    notes: z.optional(optionalText(PRICE_NOTES_MAX_LENGTH)),
  }),
  'UpdateSupplierPriceRequest',
);
export type UpdateSupplierPriceRequest = z.input<
  typeof updateSupplierPriceRequestSchema
>;
export type UpdateSupplierPrice = z.output<
  typeof updateSupplierPriceRequestSchema
>;

/** POST /api/supplier-prices */
export const createSupplierPriceRequestSchema = named(
  z.object({
    productBrandId: z.uuid('Pick a product item.'),
    supplierId: z.uuid('Pick a supplier.'),
    costPrice: moneySchema,
    supplierSku: skuSchema,
    notes: z.optional(optionalText(PRICE_NOTES_MAX_LENGTH)),
  }),
  'CreateSupplierPriceRequest',
);
export type CreateSupplierPriceRequest = z.input<
  typeof createSupplierPriceRequestSchema
>;
export type CreateSupplierPrice = z.output<
  typeof createSupplierPriceRequestSchema
>;
