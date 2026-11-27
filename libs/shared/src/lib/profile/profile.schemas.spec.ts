import { addressSchema } from '../addresses/addresses.schemas';
import {
  optionalHttpsUrlSchema,
  optionalPhoneSchema,
  updateProfileRequestSchema,
} from './profile.schemas';

describe('profile schemas', () => {
  it('turns empty strings into null and normalizes the phone', () => {
    expect(
      updateProfileRequestSchema.parse({
        bio: '  ',
        facebookUrl: '',
        phone: '+880 1712-345678',
      }),
    ).toEqual({ bio: null, facebookUrl: null, phone: '+8801712345678' });
  });

  it('rejects non-https social links and bad phone numbers', () => {
    expect(
      updateProfileRequestSchema.safeParse({ xUrl: 'http://x.com/ada' })
        .success,
    ).toBe(false);
    expect(
      updateProfileRequestSchema.safeParse({ phone: '01712345678' }).success,
    ).toBe(false);
  });

  it('uppercases the country code', () => {
    expect(
      addressSchema.parse({ line1: 'Road 1', city: 'Dhaka', country: 'bd' })
        .country,
    ).toBe('BD');
  });

  it('allows removing the address with null', () => {
    expect(updateProfileRequestSchema.parse({ address: null })).toEqual({
      address: null,
    });
  });

  it('field schemas accept blanks (optional) and explain bad input', () => {
    expect(optionalHttpsUrlSchema.parse('')).toBeNull();
    expect(
      optionalHttpsUrlSchema.safeParse('http://x.com').error?.issues[0].message,
    ).toBe('Enter an https:// link.');
    expect(optionalPhoneSchema.parse('  ')).toBeNull();
    expect(optionalPhoneSchema.safeParse('017').error?.issues[0].message).toBe(
      'Use international format, e.g. +8801712345678.',
    );
  });

  it('reports missing address parts on their own fields', () => {
    const result = addressSchema.safeParse({
      line1: '',
      city: '',
      country: '',
    });
    expect(
      result.error?.issues.map((i) => [i.path.join('.'), i.message]),
    ).toEqual([
      ['line1', 'Enter the street address.'],
      ['city', 'Enter the city.'],
      ['country', 'Enter the country code.'],
    ]);
  });
});
