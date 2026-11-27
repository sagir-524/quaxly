import * as z from 'zod/mini';
import {
  named,
  optionalText,
  personNameSchema,
  requiredText,
} from '../common/common.schemas';
import { BIO_MAX_LENGTH } from '../common/constants';

/** Trimmed; an empty string becomes null before the inner schema runs. */
const blankToNull = <T extends z.ZodMiniType<unknown, string>>(inner: T) =>
  z.nullable(
    z.pipe(
      z.pipe(
        z.string().check(z.trim()),
        z.transform((v: string) => (v === '' ? null : v)),
      ),
      z.nullable(inner),
    ),
  );

/** E.164 phone number, e.g. +8801712345678 (spaces, dashes and brackets are removed). */
export const phoneSchema = z.pipe(
  z.pipe(
    z.string(),
    z.transform((v: string) => v.replace(/[\s()-]/g, '')),
  ),
  z
    .string()
    .check(
      z.regex(
        /^\+[1-9]\d{6,14}$/,
        'Use international format, e.g. +8801712345678.',
      ),
    ),
);

/** Optional phone (field-level; also used by the profile form). */
export const optionalPhoneSchema = blankToNull(phoneSchema);

/** Optional https link, e.g. a social profile or avatar (blank → null). */
export const optionalHttpsUrlSchema = blankToNull(
  z
    .url({ protocol: /^https$/, error: 'Enter an https:// link.' })
    .check(z.maxLength(2048, 'Use at most 2048 characters.')),
);

export const bioSchema = optionalText(BIO_MAX_LENGTH);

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

/** GET /api/profile — the signed-in user's own profile. */
export const profileSchema = named(
  z.object({
    name: z.string(),
    email: z.email(),
    avatarUrl: z.nullable(z.url()),
    phone: z.nullable(z.string()),
    bio: z.nullable(z.string()),
    facebookUrl: z.nullable(z.url()),
    linkedinUrl: z.nullable(z.url()),
    xUrl: z.nullable(z.url()),
    instagramUrl: z.nullable(z.url()),
    address: z.nullable(
      z.object({
        label: z.nullable(z.string()),
        line1: z.string(),
        line2: z.nullable(z.string()),
        city: z.string(),
        state: z.nullable(z.string()),
        postalCode: z.nullable(z.string()),
        country: z.string(),
      }),
    ),
  }),
  'Profile',
);
export type Profile = z.infer<typeof profileSchema>;

/**
 * PATCH /api/profile — omitted fields are left unchanged, `null` (or an empty string)
 * clears a field, and `address: null` removes the address. The email can't be changed here.
 */
export const updateProfileRequestSchema = named(
  z.partial(
    z.object({
      name: personNameSchema,
      avatarUrl: optionalHttpsUrlSchema,
      phone: optionalPhoneSchema,
      bio: bioSchema,
      facebookUrl: optionalHttpsUrlSchema,
      linkedinUrl: optionalHttpsUrlSchema,
      xUrl: optionalHttpsUrlSchema,
      instagramUrl: optionalHttpsUrlSchema,
      address: z.nullable(addressSchema),
    }),
  ),
  'UpdateProfileRequest',
);
export type UpdateProfileRequest = z.input<typeof updateProfileRequestSchema>;
export type UpdateProfile = z.output<typeof updateProfileRequestSchema>;
