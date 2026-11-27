import { relations, sql } from 'drizzle-orm';
import {
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { id, timestamps } from './_columns';
import { brands } from './brands';
import { categories } from './categories';
import { suppliers } from './suppliers';

/** Money: exact decimal, read and written as a string ("1250.00"). Single app currency. */
const money = () => numeric({ precision: 14, scale: 2 });

/**
 * A generic product, independent of who makes it (e.g. "9W LED bulb").
 * What we actually buy and sell is a product from a brand: see `productBrands`.
 */
export const products = pgTable(
  'products',
  {
    id: id(),
    name: text().notNull(),
    description: text(),
    /** Unit the product is counted in, e.g. "pcs", "kg", "box". */
    unit: text().notNull().default('pcs'),
    /** Soft delete: while set, the product is deactivated (reversible). */
    deactivatedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex('products_name_unique').on(sql`lower(${t.name})`)],
);

/** Which categories a product is in (many to many). */
export const productCategoryLinks = pgTable(
  'product_category_links',
  {
    id: id(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    categoryId: uuid()
      .notNull()
      .references(() => categories.id, { onDelete: 'cascade' }),
  },
  (t) => [
    uniqueIndex('product_category_links_unique').on(t.productId, t.categoryId),
    index('product_category_links_category_idx').on(t.categoryId),
  ],
);

/**
 * A product made by a specific brand: the sellable item, with our sell price.
 * Orders and stock will reference this row.
 */
export const productBrands = pgTable(
  'product_brands',
  {
    id: id(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    /** Restrict: a brand with products can only be deactivated, not deleted. */
    brandId: uuid()
      .notNull()
      .references(() => brands.id, { onDelete: 'restrict' }),
    /** Our stock keeping unit code; unique (case-insensitive) when set. */
    sku: text(),
    /** Our selling price (used for sell orders). */
    sellPrice: money().notNull(),
    /** Soft delete: while set, the item is deactivated (reversible). */
    deactivatedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('product_brands_product_brand_unique').on(
      t.productId,
      t.brandId,
    ),
    uniqueIndex('product_brands_sku_unique').on(sql`lower(${t.sku})`),
    index('product_brands_brand_id_idx').on(t.brandId),
  ],
);

/** What a supplier charges us for a product-brand item (used for purchase orders). */
export const supplierPrices = pgTable(
  'supplier_prices',
  {
    id: id(),
    productBrandId: uuid()
      .notNull()
      .references(() => productBrands.id, { onDelete: 'cascade' }),
    supplierId: uuid()
      .notNull()
      .references(() => suppliers.id, { onDelete: 'cascade' }),
    costPrice: money().notNull(),
    /** The supplier's own code for the item. */
    supplierSku: text(),
    notes: text(),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('supplier_prices_item_supplier_unique').on(
      t.productBrandId,
      t.supplierId,
    ),
    index('supplier_prices_supplier_id_idx').on(t.supplierId),
  ],
);

export const productsRelations = relations(products, ({ many }) => ({
  categories: many(productCategoryLinks),
  brands: many(productBrands),
}));

export const productCategoryLinksRelations = relations(
  productCategoryLinks,
  ({ one }) => ({
    product: one(products, {
      fields: [productCategoryLinks.productId],
      references: [products.id],
    }),
    category: one(categories, {
      fields: [productCategoryLinks.categoryId],
      references: [categories.id],
    }),
  }),
);

export const productBrandsRelations = relations(
  productBrands,
  ({ one, many }) => ({
    product: one(products, {
      fields: [productBrands.productId],
      references: [products.id],
    }),
    brand: one(brands, {
      fields: [productBrands.brandId],
      references: [brands.id],
    }),
    supplierPrices: many(supplierPrices),
  }),
);

export const supplierPricesRelations = relations(supplierPrices, ({ one }) => ({
  productBrand: one(productBrands, {
    fields: [supplierPrices.productBrandId],
    references: [productBrands.id],
  }),
  supplier: one(suppliers, {
    fields: [supplierPrices.supplierId],
    references: [suppliers.id],
  }),
}));

export type ProductRow = typeof products.$inferSelect;
export type ProductBrandRow = typeof productBrands.$inferSelect;
export type SupplierPriceRow = typeof supplierPrices.$inferSelect;
