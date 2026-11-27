import {
  listCategoriesQuerySchema,
  categoryListSchema,
  categorySchema,
  saveCategoryRequestSchema,
  updateStatusRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListCategoriesQueryDto extends createZodDto(
  listCategoriesQuerySchema,
) {}
export class SaveCategoryDto extends createZodDto(
  saveCategoryRequestSchema,
) {}
export class UpdateCategoryStatusDto extends createZodDto(
  updateStatusRequestSchema,
) {}
export class CategoryDto extends createZodDto(categorySchema) {}
export class CategoryListDto extends createZodDto(
  categoryListSchema,
) {}
