import { quantitySchema, signedQuantitySchema } from './stock-quantity.schemas';

describe('stock quantity schemas', () => {
  it('accepts positive quantities with up to 3 decimals', () => {
    expect(quantitySchema.parse(' 12 ')).toBe('12');
    expect(quantitySchema.parse('2.5')).toBe('2.5');
    expect(quantitySchema.parse('0.125')).toBe('0.125');
    for (const bad of ['', '0', '0.000', '-1', '1.2345', '1e3', 'abc', '1,000']) {
      expect(quantitySchema.safeParse(bad).success).toBe(false);
    }
  });

  it('accepts signed, non-zero changes', () => {
    expect(signedQuantitySchema.parse('5')).toBe('5');
    expect(signedQuantitySchema.parse('-2.5')).toBe('-2.5');
    for (const bad of ['', '0', '-0', '+1', '--1', '1.2345']) {
      expect(signedQuantitySchema.safeParse(bad).success).toBe(false);
    }
  });
});
