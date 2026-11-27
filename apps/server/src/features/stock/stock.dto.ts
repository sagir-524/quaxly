import {
  adjustStockRequestSchema,
  listStockMovementsQuerySchema,
  listStockQuerySchema,
  setReorderLevelRequestSchema,
  stockLevelSchema,
  stockListSchema,
  stockMovementListSchema,
  stockMovementSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListStockQueryDto extends createZodDto(listStockQuerySchema) {}
export class SetReorderLevelDto extends createZodDto(setReorderLevelRequestSchema) {}
export class StockLevelDto extends createZodDto(stockLevelSchema) {}
export class StockListDto extends createZodDto(stockListSchema) {}

export class ListStockMovementsQueryDto extends createZodDto(
  listStockMovementsQuerySchema,
) {}
export class AdjustStockDto extends createZodDto(adjustStockRequestSchema) {}
export class StockMovementDto extends createZodDto(stockMovementSchema) {}
export class StockMovementListDto extends createZodDto(stockMovementListSchema) {}
