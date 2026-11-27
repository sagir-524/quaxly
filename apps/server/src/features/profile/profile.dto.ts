import { profileSchema, updateProfileRequestSchema } from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class ProfileDto extends createZodDto(profileSchema) {}
export class UpdateProfileDto extends createZodDto(
  updateProfileRequestSchema,
) {}
