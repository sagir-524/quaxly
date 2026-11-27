import * as z from 'zod/mini';
import {
  addressResponseSchema,
  addressSchema,
} from '../addresses/addresses.schemas';
import {
  isoDateTimeSchema,
  listQueryShape,
  named,
  optionalEmailSchema,
  optionalText,
  paginatedSchema,
  recordStatusSchema,
  requiredText,
} from '../common/common.schemas';
import {
  optionalHttpsUrlSchema,
  optionalPhoneSchema,
} from '../profile/profile.schemas';

export const SUPPLIER_NAME_MAX_LENGTH = 100;
export const SUPPLIER_NOTES_MAX_LENGTH = 1000;

export const supplierSchema = named(
  z.object({
    id: z.uuid(),
    name: z.string(),
    contactName: z.nullable(z.string()),
    email: z.nullable(z.string()),
    phone: z.nullable(z.string()),
    websiteUrl: z.nullable(z.url()),
    notes: z.nullable(z.string()),
    address: z.nullable(addressResponseSchema),
    status: recordStatusSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
    deactivatedAt: z.nullable(isoDateTimeSchema),
  }),
  'Supplier',
);
export type Supplier = z.infer<typeof supplierSchema>;

export const SUPPLIER_SORT_COLUMNS = [
  'name',
  'contactName',
  'city',
  'createdAt',
  'updatedAt',
] as const;
export type SupplierSortColumn = (typeof SUPPLIER_SORT_COLUMNS)[number];

/** GET /api/suppliers */
export const listSuppliersQuerySchema = named(
  z.object({
    ...listQueryShape(SUPPLIER_SORT_COLUMNS, 'name'),
    status: z.optional(recordStatusSchema),
  }),
  'ListSuppliersQuery',
);
export type ListSuppliersQuery = z.input<typeof listSuppliersQuerySchema>;

export const supplierListSchema = paginatedSchema(
  supplierSchema,
  'SupplierList',
);
export type SupplierList = z.infer<typeof supplierListSchema>;

const supplierDetailsShape = {
  name: requiredText('Enter a supplier name.', SUPPLIER_NAME_MAX_LENGTH),
  contactName: z.optional(optionalText(100)),
  email: z.optional(optionalEmailSchema),
  phone: z.optional(optionalPhoneSchema),
  websiteUrl: z.optional(optionalHttpsUrlSchema),
  notes: z.optional(optionalText(SUPPLIER_NOTES_MAX_LENGTH)),
};

/** The supplier fields without the address (for forms where it's left out). */
export const supplierDetailsSchema = z.object(supplierDetailsShape);

/**
 * POST /api/suppliers and PATCH /api/suppliers/:id (full replacement).
 * `address: null` (or omitted) means the supplier has no address.
 */
export const saveSupplierRequestSchema = named(
  z.object({
    ...supplierDetailsShape,
    address: z.optional(z.nullable(addressSchema)),
  }),
  'SaveSupplierRequest',
);
export type SaveSupplierRequest = z.input<typeof saveSupplierRequestSchema>;
export type SaveSupplier = z.output<typeof saveSupplierRequestSchema>;
