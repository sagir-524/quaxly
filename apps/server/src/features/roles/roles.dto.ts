import {
  listRolesQuerySchema,
  permissionCatalogueSchema,
  roleListSchema,
  roleSchema,
  saveRoleRequestSchema,
  updateRoleStatusRequestSchema,
} from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ListRolesQueryDto extends createZodDto(listRolesQuerySchema) {}
export class SaveRoleDto extends createZodDto(saveRoleRequestSchema) {}
export class UpdateRoleStatusDto extends createZodDto(
  updateRoleStatusRequestSchema,
) {}
export class RoleDto extends createZodDto(roleSchema) {}
export class RoleListDto extends createZodDto(roleListSchema) {}
export class PermissionCatalogueDto extends createZodDto(
  permissionCatalogueSchema,
) {}
