import { moneySchema } from '../common/common.schemas';
import {
  createProductBrandRequestSchema,
  saveProductRequestSchema,
} from './products.schemas';

const uuid = '0190f5c2-7b1a-7c3e-9a4b-1d2e3f405162';

describe('product schemas', () => {
  it('accepts money as a decimal string with up to 2 decimals', () => {
    expect(moneySchema.parse(' 120 ')).toBe('120');
    expect(moneySchema.parse('120.5')).toBe('120.5');
    expect(moneySchema.parse('0.99')).toBe('0.99');
    for (const bad of ['', '-1', '1.234', '1e3', 'abc', '1,000']) {
      expect(moneySchema.safeParse(bad).success).toBe(false);
    }
  });

  it('dedupes product category ids and normalizes blanks', () => {
    expect(
      saveProductRequestSchema.parse({
        name: ' LED bulb ',
        description: '',
        unit: 'pcs',
        categoryIds: [uuid, uuid],
      }),
    ).toEqual({
      name: 'LED bulb',
      description: null,
      unit: 'pcs',
      categoryIds: [uuid],
    });
    expect(
      saveProductRequestSchema.parse({ name: 'Kettle', unit: 'pcs' })
        .categoryIds,
    ).toEqual([]);
  });

  it('requires a product, brand and sell price for a brand item', () => {
    expect(
      createProductBrandRequestSchema.parse({
        productId: uuid,
        brandId: uuid,
        sku: ' ',
        sellPrice: '99.90',
      }),
    ).toMatchObject({ sku: null, sellPrice: '99.90' });
    expect(
      createProductBrandRequestSchema.safeParse({
        productId: uuid,
        brandId: uuid,
      }).success,
    ).toBe(false);
  });
});
