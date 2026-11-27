import {
  createSupplierPriceRequestSchema,
  listSupplierPricesQuerySchema,
  supplierPriceListSchema,
  supplierPriceSchema,
  updateSupplierPriceRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListSupplierPricesQueryDto extends createZodDto(
  listSupplierPricesQuerySchema,
) {}
export class CreateSupplierPriceDto extends createZodDto(
  createSupplierPriceRequestSchema,
) {}
export class UpdateSupplierPriceDto extends createZodDto(
  updateSupplierPriceRequestSchema,
) {}
export class SupplierPriceDto extends createZodDto(supplierPriceSchema) {}
export class SupplierPriceListDto extends createZodDto(supplierPriceListSchema) {}
