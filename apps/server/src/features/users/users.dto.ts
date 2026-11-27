import {
  adminUserListSchema,
  adminUserSchema,
  listUsersQuerySchema,
  setUserRolesRequestSchema,
  updateUserStatusRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListUsersQueryDto extends createZodDto(listUsersQuerySchema) {}
export class UpdateUserStatusDto extends createZodDto(
  updateUserStatusRequestSchema,
) {}
export class SetUserRolesDto extends createZodDto(setUserRolesRequestSchema) {}
export class AdminUserDto extends createZodDto(adminUserSchema) {}
export class AdminUserListDto extends createZodDto(adminUserListSchema) {}
