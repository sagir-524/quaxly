import {
  approveStockTransferRequestSchema,
  cancelStockTransferRequestSchema,
  createStockTransferRequestSchema,
  listStockTransfersQuerySchema,
  stockTransferListSchema,
  stockTransferSchema,
  stockTransferStepRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListStockTransfersQueryDto extends createZodDto(
  listStockTransfersQuerySchema,
) {}
export class StockTransferListDto extends createZodDto(stockTransferListSchema) {}
export class StockTransferDto extends createZodDto(stockTransferSchema) {}
export class CreateStockTransferDto extends createZodDto(
  createStockTransferRequestSchema,
) {}
export class ApproveStockTransferDto extends createZodDto(
  approveStockTransferRequestSchema,
) {}
export class CancelStockTransferDto extends createZodDto(
  cancelStockTransferRequestSchema,
) {}
export class StockTransferStepDto extends createZodDto(stockTransferStepRequestSchema) {}
