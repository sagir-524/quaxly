import * as z from 'zod/mini';
import { named, optionalText, requiredText } from '../common/common.schemas';

/** A postal address in requests (profile, warehouses, suppliers). */
export const addressSchema = named(
  z.object({
    label: z.optional(optionalText(100)),
    line1: requiredText('Enter the street address.', 200),
    line2: z.optional(optionalText(200)),
    city: requiredText('Enter the city.', 100),
    state: z.optional(optionalText(100)),
    postalCode: z.optional(optionalText(20)),
    country: z
      .string()
      .check(
        z.trim(),
        z.toUpperCase(),
        z.minLength(1, { error: 'Enter the country code.', abort: true }),
        z.regex(/^[A-Z]{2}$/, 'Use a 2-letter country code, e.g. BD.'),
      ),
  }),
  'Address',
);
export type Address = z.output<typeof addressSchema>;
export type AddressInput = z.input<typeof addressSchema>;

/** A postal address in responses. */
export const addressResponseSchema = named(
  z.object({
    label: z.nullable(z.string()),
    line1: z.string(),
    line2: z.nullable(z.string()),
    city: z.string(),
    state: z.nullable(z.string()),
    postalCode: z.nullable(z.string()),
    country: z.string(),
  }),
  'AddressResponse',
);
export type AddressResponse = z.infer<typeof addressResponseSchema>;
