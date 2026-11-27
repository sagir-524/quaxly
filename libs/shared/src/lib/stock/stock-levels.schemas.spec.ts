import { setReorderLevelRequestSchema } from './stock-levels.schemas';

const a = '0190f5c2-7b1a-7c3e-9a4b-1d2e3f405162';
const b = '0190f5c2-7b1a-7c3e-9a4b-1d2e3f405163';

describe('stock level schemas', () => {
  it('allows zero and blank (cleared) reorder levels', () => {
    const base = { warehouseId: a, productBrandId: b };
    expect(
      setReorderLevelRequestSchema.parse({ ...base, reorderLevel: '0' }).reorderLevel,
    ).toBe('0');
    expect(
      setReorderLevelRequestSchema.parse({ ...base, reorderLevel: '' }).reorderLevel,
    ).toBeNull();
    expect(
      setReorderLevelRequestSchema.parse({ ...base, reorderLevel: null }).reorderLevel,
    ).toBeNull();
  });
});
