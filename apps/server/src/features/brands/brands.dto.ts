import {
  brandListSchema,
  brandSchema,
  listBrandsQuerySchema,
  saveBrandRequestSchema,
  updateStatusRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListBrandsQueryDto extends createZodDto(listBrandsQuerySchema) {}
export class SaveBrandDto extends createZodDto(saveBrandRequestSchema) {}
export class UpdateBrandStatusDto extends createZodDto(
  updateStatusRequestSchema,
) {}
export class BrandDto extends createZodDto(brandSchema) {}
export class BrandListDto extends createZodDto(brandListSchema) {}
