import {
  createProductBrandRequestSchema,
  listProductBrandsQuerySchema,
  productBrandListSchema,
  productBrandSchema,
  updateProductBrandRequestSchema,
  updateStatusRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListProductBrandsQueryDto extends createZodDto(
  listProductBrandsQuerySchema,
) {}
export class CreateProductBrandDto extends createZodDto(
  createProductBrandRequestSchema,
) {}
export class UpdateProductBrandDto extends createZodDto(
  updateProductBrandRequestSchema,
) {}
export class UpdateProductBrandStatusDto extends createZodDto(
  updateStatusRequestSchema,
) {}
export class ProductBrandDto extends createZodDto(productBrandSchema) {}
export class ProductBrandListDto extends createZodDto(productBrandListSchema) {}
