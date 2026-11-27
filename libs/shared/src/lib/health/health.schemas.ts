import * as z from 'zod/mini';
import { named } from '../common/common.schemas';

const upDownSchema = z.enum(['up', 'down']);

/** GET /api/health */
export const healthSchema = named(
  z.object({
    status: z.enum(['ok', 'error']),
    db: upDownSchema,
    redis: upDownSchema,
  }),
  'Health',
);
export type Health = z.infer<typeof healthSchema>;
