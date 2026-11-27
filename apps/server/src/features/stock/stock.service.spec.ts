const noopDecorator = () => () => undefined;
jest.mock('../../core/database', () => ({
  ...jest.requireActual('../../core/database/errors'),
  ...jest.requireActual('../../core/database/list-query'),
  InjectDb: noopDecorator,
}));

import type { Database } from '../../core/database';
import type { StockLedgerService } from './stock-ledger.service';
import { StockService } from './stock.service';

const USER = '01a218b2-5311-7d0c-8572-86fa7f306c00';
const ITEM = '01a218b2-5311-7d0c-8572-86fa7f306c01';
const WH = '01a218b2-5311-7d0c-8572-86fa7f306ca0';

function setup() {
  const tx = { tx: true };
  const db = {
    transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const ledger = {
    assertActive: jest.fn().mockResolvedValue(undefined),
    post: jest.fn().mockResolvedValue('movement-1'),
  };
  const service = new StockService(
    db as unknown as Database,
    ledger as unknown as StockLedgerService,
  );
  jest
    .spyOn(service as unknown as Record<string, jest.Mock>, 'getMovement')
    .mockImplementation(async (id: string) => ({ id }));
  return { service, ledger, tx };
}

describe('StockService', () => {
  it('posts an adjustment with its reason after checking the warehouse and item are active', async () => {
    const { service, ledger, tx } = setup();
    const result = await service.adjust(
      { warehouseId: WH, productBrandId: ITEM, quantity: '-1', reason: 'damaged' },
      USER,
    );
    expect(ledger.assertActive).toHaveBeenCalledWith([WH], [ITEM]);
    expect(ledger.post).toHaveBeenCalledWith(
      tx,
      expect.objectContaining({ type: 'adjustment', quantity: '-1', reason: 'damaged' }),
      USER,
    );
    expect(result).toEqual({ id: 'movement-1' });
  });

  it('posts nothing when the item is inactive', async () => {
    const { service, ledger } = setup();
    ledger.assertActive.mockRejectedValue(new Error('The product item is deactivated'));
    await expect(
      service.adjust(
        { warehouseId: WH, productBrandId: ITEM, quantity: '1', reason: 'found' },
        USER,
      ),
    ).rejects.toThrow('deactivated');
    expect(ledger.post).not.toHaveBeenCalled();
  });
});
