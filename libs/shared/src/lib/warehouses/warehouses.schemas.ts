import * as z from 'zod/mini';
import {
  addressResponseSchema,
  addressSchema,
} from '../addresses/addresses.schemas';
import {
  isoDateTimeSchema,
  listQueryShape,
  named,
  optionalText,
  paginatedSchema,
  recordStatusSchema,
  requiredText,
} from '../common/common.schemas';
import { optionalPhoneSchema } from '../profile/profile.schemas';

export const WAREHOUSE_NAME_MAX_LENGTH = 100;
export const WAREHOUSE_DESCRIPTION_MAX_LENGTH = 1000;

export const warehouseSchema = named(
  z.object({
    id: z.uuid(),
    name: z.string(),
    description: z.nullable(z.string()),
    phone: z.nullable(z.string()),
    address: addressResponseSchema,
    status: recordStatusSchema,
    createdAt: isoDateTimeSchema,
    updatedAt: isoDateTimeSchema,
    deactivatedAt: z.nullable(isoDateTimeSchema),
  }),
  'Warehouse',
);
export type Warehouse = z.infer<typeof warehouseSchema>;

export const WAREHOUSE_SORT_COLUMNS = [
  'name',
  'city',
  'createdAt',
  'updatedAt',
] as const;
export type WarehouseSortColumn = (typeof WAREHOUSE_SORT_COLUMNS)[number];

/** GET /api/warehouses */
export const listWarehousesQuerySchema = named(
  z.object({
    ...listQueryShape(WAREHOUSE_SORT_COLUMNS, 'name'),
    status: z.optional(recordStatusSchema),
  }),
  'ListWarehousesQuery',
);
export type ListWarehousesQuery = z.input<typeof listWarehousesQuerySchema>;

export const warehouseListSchema = paginatedSchema(
  warehouseSchema,
  'WarehouseList',
);
export type WarehouseList = z.infer<typeof warehouseListSchema>;

/** POST /api/warehouses and PATCH /api/warehouses/:id (full replacement). */
export const saveWarehouseRequestSchema = named(
  z.object({
    name: requiredText('Enter a warehouse name.', WAREHOUSE_NAME_MAX_LENGTH),
    description: z.optional(optionalText(WAREHOUSE_DESCRIPTION_MAX_LENGTH)),
    phone: z.optional(optionalPhoneSchema),
    address: addressSchema,
  }),
  'SaveWarehouseRequest',
);
export type SaveWarehouseRequest = z.input<typeof saveWarehouseRequestSchema>;
export type SaveWarehouse = z.output<typeof saveWarehouseRequestSchema>;
