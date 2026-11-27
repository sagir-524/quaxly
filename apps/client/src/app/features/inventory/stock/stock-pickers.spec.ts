import type { StockItem } from '@quaxly/shared';
import { filterLabel, itemName, quantityValue, roundQuantity } from './stock-pickers';

const ITEM: StockItem = {
  id: '0b7e2d4c-1f3a-4c5d-9e8f-000000000001',
  productId: '0b7e2d4c-1f3a-4c5d-9e8f-000000000002',
  productName: 'LED bulb',
  brandId: '0b7e2d4c-1f3a-4c5d-9e8f-000000000003',
  brandName: 'Lumora',
  sku: null,
  unit: 'pcs',
};

describe('stock pickers helpers', () => {
  it('names stock items and product-brand items alike', () => {
    expect(itemName(ITEM)).toBe('Lumora LED bulb');
  });

  it('reads only positive amounts from a quantity field', () => {
    expect(quantityValue(' 2.5 ')).toBe(2.5);
    for (const bad of ['', ' ', '0', '-1', 'abc']) {
      expect(quantityValue(bad)).toBeNull();
    }
  });

  it('rounds float noise away for display', () => {
    expect(roundQuantity(0.1 + 0.2)).toBe(0.3);
    expect(roundQuantity(10 - 9.999)).toBe(0.001);
  });

  it('labels an item or product filter after the first row when it matches', () => {
    expect(filterLabel({}, ITEM)).toBeNull();
    expect(filterLabel({ productBrandId: ITEM.id }, ITEM)).toBe('Lumora LED bulb');
    expect(filterLabel({ productBrandId: ITEM.id }, undefined)).toBe('One product item');
    expect(filterLabel({ productId: ITEM.productId }, ITEM)).toBe('LED bulb');
    expect(filterLabel({ productId: 'other' }, ITEM)).toBe('One product');
  });
});
