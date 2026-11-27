import { adjustStockRequestSchema } from './stock-movements.schemas';

const a = '0190f5c2-7b1a-7c3e-9a4b-1d2e3f405162';
const b = '0190f5c2-7b1a-7c3e-9a4b-1d2e3f405163';

describe('stock movement schemas', () => {
  it('turns a blank note into null on adjustments', () => {
    expect(
      adjustStockRequestSchema.parse({
        warehouseId: a,
        productBrandId: b,
        quantity: '10',
        reason: 'found',
        note: ' ',
      }),
    ).toEqual({ warehouseId: a, productBrandId: b, quantity: '10', reason: 'found', note: null });
  });

  it('requires a reason on adjustments', () => {
    const base = { warehouseId: a, productBrandId: b, quantity: '-1' };
    expect(adjustStockRequestSchema.safeParse(base).success).toBe(false);
    expect(adjustStockRequestSchema.parse({ ...base, reason: 'damaged' }).reason).toBe(
      'damaged',
    );
  });
});
