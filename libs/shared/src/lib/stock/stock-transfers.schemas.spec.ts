import {
  approveStockTransferRequestSchema,
  cancelStockTransferRequestSchema,
  createStockTransferRequestSchema,
  formatTransferNumber,
} from './stock-transfers.schemas';

const a = '0190f5c2-7b1a-7c3e-9a4b-1d2e3f405162';
const b = '0190f5c2-7b1a-7c3e-9a4b-1d2e3f405163';
const item1 = '0190f5c2-7b1a-7c3e-9a4b-1d2e3f405171';
const item2 = '0190f5c2-7b1a-7c3e-9a4b-1d2e3f405172';

describe('stock transfer schemas', () => {
  const valid = {
    fromWarehouseId: a,
    toWarehouseId: b,
    items: [
      { productBrandId: item1, quantity: '4' },
      { productBrandId: item2, quantity: '1.5' },
    ],
  };

  it('accepts a transfer of several items', () => {
    expect(createStockTransferRequestSchema.parse({ ...valid, note: ' ' })).toEqual({
      ...valid,
      note: null,
    });
  });

  it('rejects a transfer to the same warehouse', () => {
    const result = createStockTransferRequestSchema.safeParse({
      ...valid,
      toWarehouseId: a,
    });
    expect(result.error?.issues.map((i) => i.path)).toEqual([['toWarehouseId']]);
  });

  it('needs at least one item', () => {
    const result = createStockTransferRequestSchema.safeParse({ ...valid, items: [] });
    expect(result.error?.issues[0]).toMatchObject({
      path: ['items'],
      message: 'Add at least one item.',
    });
  });

  it('flags the repeated line of a duplicate item', () => {
    const result = createStockTransferRequestSchema.safeParse({
      ...valid,
      items: [...valid.items, { productBrandId: item1, quantity: '2' }],
    });
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ['items', 2, 'productBrandId'],
        message: 'This item is already in the transfer.',
      }),
    ]);
  });

  it('validates each line quantity', () => {
    const result = createStockTransferRequestSchema.safeParse({
      ...valid,
      items: [{ productBrandId: item1, quantity: '0' }],
    });
    expect(result.error?.issues[0].path).toEqual(['items', 0, 'quantity']);
  });

  it('requires a cancel reason', () => {
    expect(cancelStockTransferRequestSchema.safeParse({ reason: '  ' }).success).toBe(
      false,
    );
    expect(cancelStockTransferRequestSchema.parse({ reason: ' No van ' }).reason).toBe(
      'No van',
    );
  });

  it('requires an ISO estimated delivery time to approve', () => {
    expect(
      approveStockTransferRequestSchema.safeParse({ estimatedDeliveryAt: '' }).success,
    ).toBe(false);
    expect(
      approveStockTransferRequestSchema.safeParse({
        estimatedDeliveryAt: '2026-12-01T10:00:00.000Z',
      }).success,
    ).toBe(true);
  });

  it('formats transfer numbers', () => {
    expect(formatTransferNumber(42)).toBe('TR-00042');
    expect(formatTransferNumber(123456)).toBe('TR-123456');
  });
});
