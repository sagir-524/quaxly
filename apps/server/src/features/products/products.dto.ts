import {
  listProductsQuerySchema,
  productListSchema,
  productSchema,
  saveProductRequestSchema,
  updateStatusRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListProductsQueryDto extends createZodDto(listProductsQuerySchema) {}
export class SaveProductDto extends createZodDto(saveProductRequestSchema) {}
export class UpdateProductStatusDto extends createZodDto(
  updateStatusRequestSchema,
) {}
export class ProductDto extends createZodDto(productSchema) {}
export class ProductListDto extends createZodDto(productListSchema) {}
