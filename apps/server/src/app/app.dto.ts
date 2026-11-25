import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const messageSchema = z
  .object({ message: z.string().describe('Greeting from the API') })
  .meta({ id: 'Message' });

export class MessageDto extends createZodDto(messageSchema) {}
