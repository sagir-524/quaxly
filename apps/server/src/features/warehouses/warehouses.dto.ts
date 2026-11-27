import {
  listWarehousesQuerySchema,
  saveWarehouseRequestSchema,
  updateStatusRequestSchema,
  warehouseListSchema,
  warehouseSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListWarehousesQueryDto extends createZodDto(
  listWarehousesQuerySchema,
) {}
export class SaveWarehouseDto extends createZodDto(saveWarehouseRequestSchema) {}
export class UpdateWarehouseStatusDto extends createZodDto(
  updateStatusRequestSchema,
) {}
export class WarehouseDto extends createZodDto(warehouseSchema) {}
export class WarehouseListDto extends createZodDto(warehouseListSchema) {}
