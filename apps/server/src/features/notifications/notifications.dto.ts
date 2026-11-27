import { notificationListSchema } from '@quaxly/shared';
import { createZodDto } from 'nestjs-zod';

// Schemas live in @quaxly/shared (the API contract); these classes make them Nest DTOs.
export class NotificationListDto extends createZodDto(notificationListSchema) {}
