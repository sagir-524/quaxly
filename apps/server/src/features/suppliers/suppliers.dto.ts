import {
  listSuppliersQuerySchema,
  saveSupplierRequestSchema,
  supplierListSchema,
  supplierSchema,
  updateStatusRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListSuppliersQueryDto extends createZodDto(
  listSuppliersQuerySchema,
) {}
export class SaveSupplierDto extends createZodDto(saveSupplierRequestSchema) {}
export class UpdateSupplierStatusDto extends createZodDto(
  updateStatusRequestSchema,
) {}
export class SupplierDto extends createZodDto(supplierSchema) {}
export class SupplierListDto extends createZodDto(supplierListSchema) {}
