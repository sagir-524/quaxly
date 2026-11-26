import { z } from 'zod';

const upDownSchema = z.enum(['up', 'down']);

/** GET /api/health */
export const healthSchema = z
  .object({
    status: z.enum(['ok', 'error']),
    db: upDownSchema,
    redis: upDownSchema,
  })
  .meta({ id: 'Health' });
export type Health = z.infer<typeof healthSchema>;
