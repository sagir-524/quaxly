import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const healthSchema = z
  .object({
    status: z.enum(['ok', 'error']),
    db: z.enum(['up', 'down']),
    redis: z.enum(['up', 'down']),
  })
  .meta({ id: 'Health' });

export class HealthDto extends createZodDto(healthSchema) {}
