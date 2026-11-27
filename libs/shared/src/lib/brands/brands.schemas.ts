import * as z from 'zod/mini';
import {
  isoDateTimeSchema,
  listQueryShape,
  named,
  optionalText,
  paginatedSchema,
  recordStatusSchema,
  requiredText,
} from '../common/common.schemas';
import { optionalHttpsUrlSchema } from '../profile/profile.schemas';

export const BRAND_NAME_MAX_LENGTH = 100;
export const BRAND_DESCRIPTION_MAX_LENGTH = 1000;

export const brandSchema = named(
  z.object({
    id: z.uuid(),
    name: z.string(),
    description: z.nullable(z.string()),
    logoUrl: z.nullable(z.url()),
    websiteUrl: z.nullable(z.url()),
    status: recordStatusSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
    deactivatedAt: z.nullable(isoDateTimeSchema),
  }),
  'Brand',
);
export type Brand = z.infer<typeof brandSchema>;

export const BRAND_SORT_COLUMNS = ['name', 'createdAt', 'updatedAt'] as const;
export type BrandSortColumn = (typeof BRAND_SORT_COLUMNS)[number];

/** GET /api/brands */
export const listBrandsQuerySchema = named(
  z.object({
    ...listQueryShape(BRAND_SORT_COLUMNS, 'name'),
    status: z.optional(recordStatusSchema),
  }),
  'ListBrandsQuery',
);
export type ListBrandsQuery = z.input<typeof listBrandsQuerySchema>;

export const brandListSchema = paginatedSchema(brandSchema, 'BrandList');
export type BrandList = z.infer<typeof brandListSchema>;

/** POST /api/brands and PATCH /api/brands/:id (full replacement). */
export const saveBrandRequestSchema = named(
  z.object({
    name: requiredText('Enter a brand name.', BRAND_NAME_MAX_LENGTH),
    description: z.optional(optionalText(BRAND_DESCRIPTION_MAX_LENGTH)),
    logoUrl: z.optional(optionalHttpsUrlSchema),
    websiteUrl: z.optional(optionalHttpsUrlSchema),
  }),
  'SaveBrandRequest',
);
export type SaveBrandRequest = z.input<typeof saveBrandRequestSchema>;
export type SaveBrand = z.output<typeof saveBrandRequestSchema>;
